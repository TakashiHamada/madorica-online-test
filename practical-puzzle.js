// 実技試験の間取りパズル（3問）。トレイに並んだ部屋のパーツを、盤面へドラッグして並べる。
// 間取りと合否の判定・調整値は floorplans.js、パーツの絵は plan-pieces.js、見た目は practical-puzzle.css。
// 最終問題だけは真ん中に黒い中庭があり、そのまわりの白いところが本当の枠になっている。
// トビダースを使うとホイールとピンチで拡大縮小でき、縮小すると枠の外側の黒が見えて、白いところに置けるようになる。
const practicalPuzzle = (() => {
  const {levels, settings, snapPosition, blockedCells, releasePosition, solved} = floorplans;
  // 画面の部品。root は実技のページで、パズルを出していない間は null。
  let root = null, space, board, layer, tray, observer;
  // 今の問（0始まり）とその間取り、mount で受け取った呼び出し先。
  let step, level, onNextStep, onFinish;
  // 盤面に置いたパーツ。id → 左上のマス [列, 行]
  const placed = new Map();
  // 盤面の見え方。offset は中央から動かした量（px）、revealed は本当の枠を見つけたか。
  let zoom, zoomEnabled, revealed, offsetX, offsetY;
  // 触れている指とマウス。pointerId → 最後のイベント
  const pointers = new Map();
  // 今の操作。drag：パーツを運ぶ、pan：盤面を動かす、pinch：2本指で拡大縮小する。
  let drag = null, pan = null, pinch = null;

  const isLastLevel = () => step === levels.length - 1;
  const hasCourtyard = () => level.courtyard.size > 0;
  const slotOf = id => tray.querySelector(`[data-slot="${id}"]`);

  // ---- 大きさを決める ----
  // トレイと盤面の大きさから、それぞれの1マスの大きさ（--unit）を決める。
  function measure() {
    // 別のタブを見ていて盤面が隠れている間は測らない。大きさ0で測ると移動した位置が中央に戻る。
    if (!board.clientWidth) return;
    const plans = Object.values(level.plans);
    const {display, flexDirection} = getComputedStyle(tray);
    // スマホ縦向きのトレイは横一列なので高さに、それ以外は枠の幅に、一番大きいパーツを合わせる。
    const available = display === 'flex' && flexDirection === 'row'
      ? (tray.clientHeight - settings.mobileLabelSpace) / Math.max(...plans.map(plan => plan.height))
      : (tray.firstElementChild.clientWidth - settings.trayTileInset) / Math.max(...plans.map(plan => plan.width));
    tray.style.setProperty('--unit', Math.min(settings.trayMaxCell, available) + 'px');
    tray.querySelectorAll('.plan-slot').forEach(placeLabel);
    drawBoard();
    // スマホで縦に収まらないときは、タブとURL欄を上へ隠し、間取り図とパーツ置き場を画面に収める。
    if (mobile.matches) $('#browser').scrollTop = $('#browser').scrollHeight;
  }
  function drawBoard() {
    const {clientWidth: width, clientHeight: height} = board;
    const margin = mobile.matches ? settings.mobileBoardMargin : settings.boardMargin;
    const maxCell = mobile.matches ? settings.mobileMaxCell : settings.maxCell;
    const base = hasCourtyard() ? Math.min(width, height) / settings.framedViewCells
      : Math.min(maxCell, width / (level.width + margin), height / (level.height + margin));
    const unit = base * zoom;
    // 盤面からはみ出した分だけ動かせる。
    const limitX = Math.max(0, (unit * level.width - board.clientWidth) / 2);
    const limitY = Math.max(0, (unit * level.height - board.clientHeight) / 2);
    offsetX = Math.min(limitX, Math.max(-limitX, offsetX));
    offsetY = Math.min(limitY, Math.max(-limitY, offsetY));
    layer.style.translate = offsetX + 'px ' + offsetY + 'px';
    board.style.setProperty('--unit', unit + 'px');
    board.classList.toggle('revealed', revealed);
  }
  // トレイの部屋名が、パーツからはみ出て描かれた図（外へ開く玄関の扉など）と重なるときは、
  // 重なった図と反対の側へ、重ならなくなるまで横にずらす。実際の表示位置を測って決める。
  function placeLabel(slot) {
    const label = slot.querySelector('small');
    label.style.removeProperty('translate');
    const svg = slot.querySelector('.plan-piece svg');
    if (!svg) return;
    const box = label.getBoundingClientRect(), frame = svg.getBoundingClientRect();
    // 床と壁は避ける相手に数えない。機種の文字の高さによって部屋名が床の下端に少し触れただけで、部屋の幅いっぱいにずれてしまう。
    const margin = settings.wallThickness * parseFloat(getComputedStyle(tray).getPropertyValue('--unit'));
    const sticksOut = rect => rect.left < frame.left - margin || rect.right > frame.right + margin
      || rect.top < frame.top - margin || rect.bottom > frame.bottom + margin;
    const hits = Array.from(svg.querySelectorAll('path, rect'), shape => shape.getBoundingClientRect())
      .filter(rect => sticksOut(rect) && rect.left < box.right && rect.right > box.left && rect.top < box.bottom && rect.bottom > box.top);
    if (!hits.length) return;
    const left = Math.min(...hits.map(rect => rect.left)), right = Math.max(...hits.map(rect => rect.right));
    const shift = (left + right) / 2 < (box.left + box.right) / 2
      ? right - box.left + settings.trayLabelGap
      : left - box.right - settings.trayLabelGap;
    label.style.translate = shift + 'px';
  }

  // ---- 拡大縮小（最終問題でトビダースを使ってから） ----
  // 一度使えば、不合格で再挑戦しても効いたまま。−／＋のボタンは出さず、ホイールとピンチだけで拡大縮小する。
  function updateZoomEnabled() {
    zoomEnabled = hasCourtyard() && state.zoomUnlocked;
    updateFrameStatus();
    updateZoomHint();
  }
  function zoomTo(value) {
    if (!zoomEnabled) return;
    zoom = Math.max(settings.minZoom, Math.min(settings.maxZoom, value));
    // 一度見つけた外枠は拡大し直しても使える。
    if (zoom <= floorplans.revealZoom(level)) revealed = true;
    updateFrameStatus();
    drawBoard();
  }
  // ブラウザの下端に出す魔法文字。コピーして同期に送れるよう、押すと全体が選ばれ、コピーボタンが出る（copy-button.js）。
  const magicText = text => `<span class="magic">${text}</span>`;
  // 右下の欄。トビダースを使うまでは同期に送る魔法文字、使った後はズーム率を出す。
  function updateFrameStatus() {
    const status = $('.frame-status');
    status.hidden = !root || !hasCourtyard();
    if (status.hidden) status.replaceChildren();
    else if (!zoomEnabled) status.innerHTML = magicText(game.magic.expand[0]);
    else status.textContent = Math.round(zoom * 100) + '%';
  }
  // 左下の欄。拡大縮小のしかた。
  function updateZoomHint() {
    const hint = $('.zoom-hint');
    hint.hidden = !zoomEnabled;
    hint.innerHTML = zoomEnabled ? magicText(game.magic.zoom[mobile.matches ? 'pinch' : 'wheel'][0]) : '';
  }

  // ---- パーツを運ぶ ----
  const clampRatio = value => Math.max(0, Math.min(1, value));
  function startDrag(source, event) {
    const id = source.dataset.plan, plan = level.plans[id];
    const rect = source.getBoundingClientRect();
    const ghost = planPieces.piece(id, plan);
    ghost.classList.add('plan-ghost');
    planPieces.addBlockedMark(ghost);
    document.body.append(ghost);
    const shadow = planPieces.shadow(plan);
    layer.append(shadow);
    source.style.visibility = 'hidden';
    drag = {
      id, plan, source, ghost, shadow,
      // パーツのどこをつかんだか（幅と高さに対する割合）。トレイの枠の余白からつかんだときは、一番近い端をつかんだことにする。
      grabX: clampRatio((event.clientX - rect.left) / rect.width), grabY: clampRatio((event.clientY - rect.top) / rect.height),
      // つかんだ指の位置と、スマホのトレイで、スクロールではなく運ぶ操作だと決まったか（onTrayTouchMove）。
      startX: event.clientX, startY: event.clientY, decided: false,
      // 最後に出した影。離した瞬間の手ブレを救うのに使う（releasePosition）。
      shown: null
    };
    moveDrag(event);
  }
  function moveDrag(event) {
    moveGhost(event);
    showShadow(event);
  }
  // 掴んでいるパーツを、盤面と同じ倍率で指やマウスに付いてこさせる。
  function moveGhost(event) {
    const {plan, ghost, grabX, grabY} = drag;
    const bounds = layer.getBoundingClientRect();
    const width = bounds.width * plan.width / level.width, height = bounds.height * plan.height / level.height;
    ghost.style.width = width + 'px';
    ghost.style.height = height + 'px';
    ghost.style.left = (event.clientX - width * grabX) + 'px';
    ghost.style.top = (event.clientY - height * grabY) + 'px';
  }
  // 嵌る位置があるときだけ、そこに掴んでいるパーツの形の影を出し、掴んでいるパーツも縁取る。
  // 無いときは、掴んでいるパーツのうち、ぶつかっているマスを赤く塗る。
  function showShadow(event) {
    const {position, blocked} = dropTarget(event);
    drag.shadow.hidden = !position;
    drag.ghost.classList.toggle('placeable', !!position);
    drag.ghost.classList.toggle('blocked', blocked.length > 0);
    // 消えるときは、塗ったマスの形を残したまま薄くする。
    if (blocked.length) planPieces.markBlocked(drag.ghost, blocked);
    if (!position) {
      if (drag.shown && drag.shown.hiddenAt === null) drag.shown.hiddenAt = event.timeStamp;
      return;
    }
    drag.shown = {position, hiddenAt: null};
    moveToCell(drag.shadow, position);
  }
  // 今離したらどうなるか。盤面の上なら、嵌るマス（置けなければ null）と、置けないときにぶつかっているマスも返す。
  function dropTarget(event) {
    const {id, plan, grabX, grabY} = drag;
    const bounds = layer.getBoundingClientRect();
    // 盤面とトレイで倍率が異なっても、つかんだ位置は同じマスに保つ。
    const x = (event.clientX - bounds.left) * level.width / bounds.width - grabX * plan.width;
    const y = (event.clientY - bounds.top) * level.height / bounds.height - grabY * plan.height;
    // 最終問題は、本当の枠を見つけるまで黒い中庭にしか置けない。
    const area = !hasCourtyard() ? level.occupied : revealed ? level.allCells : level.courtyard;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const onBoard = board.contains(hit);
    const position = onBoard ? snapPosition(level, placed, id, x, y, area) : null;
    const colliding = onBoard && !position ? blockedCells(level, placed, id, Math.round(x), Math.round(y), area) : [];
    // 置いてよいマスにまったく掛かっていない（枠の外を通っているだけの）ときは、赤くしない。
    const touchesArea = plan.cells.some(([cellX, cellY]) => area.has((Math.round(x) + cellX) + ',' + (Math.round(y) + cellY)));
    return {hit, onBoard, x, y, position, blocked: touchesArea ? colliding : []};
  }
  function drop(event) {
    const {id, source, shown} = drag;
    const target = dropTarget(event);
    const position = releasePosition(shown, target, event.timeStamp);
    cancelDrag();
    if (tray.contains(target.hit)) {
      // トレイの中で動かしただけのときは鳴らさない。
      if (placed.has(id)) playSound('pieceReturned');
      returnPiece(id, source);
    } else if (position) {
      placePiece(id, source, position);
      playSound('piecePlaced');
    }
    // 盤面に落としたのに置けなかったときは、元の場所に戻る。
    else if (target.onBoard) playSound('pieceBlocked');
  }
  function cancelDrag() {
    if (!drag) return;
    drag.ghost.remove();
    drag.shadow.remove();
    drag.source.style.visibility = '';
    drag = null;
  }
  function moveToCell(element, [col, row]) {
    element.style.left = `calc(${col} * var(--unit))`;
    element.style.top = `calc(${row} * var(--unit))`;
  }
  function placePiece(id, source, position) {
    placed.set(id, position);
    moveToCell(source, position);
    layer.append(source);
    placeLabel(slotOf(id));
  }
  function returnPiece(id, source) {
    placed.delete(id);
    source.style.removeProperty('left');
    source.style.removeProperty('top');
    const slot = slotOf(id);
    slot.prepend(source);
    placeLabel(slot);
  }

  // ---- 指とマウス ----
  // 1本目はパーツを掴むか盤面を動かし、盤面の上に2本目が来たら拡大縮小に切り替える。
  function onDown(event) {
    if (event.button !== 0) return;
    // 1本目の指（isPrimary）が来たのに前の指が残っていたら、離れた知らせが届かなかったもの。残すとピンチも移動も効かなくなる。
    if (event.isPrimary && pointers.size) resetPointers();
    if (pointers.size >= 2) return;
    // スマホでは指で狙いにくいので、トレイの枠のどこを触ってもパーツをつかめる。
    const source = event.target.closest('.plan-piece')
      ?? (mobile.matches ? event.target.closest('.plan-slot')?.querySelector('.plan-piece') : null);
    // 盤面の脇の余白も、盤面を触ったことにする。小さい画面でも指を広げてピンチできるように。
    const onBoard = space.contains(event.target);
    if (!onBoard && !source) return;
    // 2本目は盤面の上だけ。トレイから運んでいる間も受け付けない。
    if (pointers.size && (!onBoard || (drag && tray.contains(drag.source)))) return;
    pointers.set(event.pointerId, event);
    root.setPointerCapture(event.pointerId);
    if (pointers.size === 2) {
      cancelDrag();
      pan = null;
      pinch = {distance: Math.max(1, fingerDistance())};
    } else if (source) startDrag(source, event);
    else pan = {x: event.clientX - offsetX, y: event.clientY - offsetY};
  }
  // スマホのトレイは、パーツを運ぶ指の動きとスクロールが重なる。CSS の touch-action だけに任せると、
  // 少し斜めに動かしただけでブラウザがスクロールを始め、pointercancel でパーツが元の場所に戻ってしまう。
  // 指の向きをここで見て、運ぶ操作だと決めたら、以後の touchmove を止めてスクロールを始めさせない。
  function onTrayTouchMove(event) {
    if (!drag || !tray.contains(drag.source)) return;
    if (!drag.decided) {
      const touch = event.targetTouches[0];
      if (!touch) return;
      const x = Math.abs(touch.clientX - drag.startX), y = Math.abs(touch.clientY - drag.startY);
      if (Math.hypot(x, y) < settings.scrollDecision) return;
      if (isTrayScroll(x, y)) return cancelDrag();
      drag.decided = true;
    }
    if (event.cancelable) event.preventDefault();
  }
  // スマホの盤面は、パーツのないところを上下になぞると画面がスクロールする。置いたパーツを運んでいる間は、スクロールを始めさせない。
  function onBoardTouchMove(event) {
    if (drag && event.cancelable) event.preventDefault();
  }
  // 横に x、縦に y だけ動いた指が、トレイのスクロールか。スクロールする余地のないトレイや、パソコン向けの並びでは、いつも運ぶ。
  function isTrayScroll(x, y) {
    if (!mobile.matches) return false;
    const sideways = getComputedStyle(tray).flexDirection === 'row';
    const room = sideways ? tray.scrollWidth - tray.clientWidth : tray.scrollHeight - tray.clientHeight;
    const angle = (sideways ? Math.atan2(y, x) : Math.atan2(x, y)) * 180 / Math.PI;
    return room > 1 && angle <= settings.scrollAngle;
  }
  function onMove(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, event);
    if (pinch) {
      // 前に動いたときからの差で変える。ピンチの始めからの差にすると、倍率の限界を越えて動かした分、逆に動かしてもしばらく効かない。
      const distance = Math.max(1, fingerDistance());
      zoomTo(zoom * (distance / pinch.distance) ** settings.pinchRate);
      pinch.distance = distance;
    }
    else if (drag) moveDrag(event);
    else if (pan) {
      offsetX = event.clientX - pan.x;
      offsetY = event.clientY - pan.y;
      drawBoard();
    }
  }
  function onUp(event) {
    if (!pointers.delete(event.pointerId)) return;
    pinch = pan = null;
    if (drag) drop(event);
  }
  // 着信などで操作が途中で切れたら、運んでいたパーツは元の場所に戻す。
  function onCancel(event) {
    if (pointers.has(event.pointerId)) resetPointers();
  }
  function onWheel(event) {
    event.preventDefault();
    if (!drag && !pinch && event.deltaY) zoomTo(zoom * settings.wheelStep ** -Math.sign(event.deltaY));
  }
  function fingerDistance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  function resetPointers() {
    cancelDrag();
    pointers.clear();
    pinch = pan = null;
  }

  // ---- 見出しのボタン ----
  function resetPieces() {
    if (placed.size) playSound('puzzleReset');
    resetPointers();
    for (const id of placed.keys()) returnPiece(id, layer.querySelector(`[data-plan="${id}"]`));
    tray.scrollTop = tray.scrollLeft = 0;
  }
  function confirmAnswer() {
    playSound('puzzleConfirm');
    const dialog = root.querySelector('dialog');
    dialog.showModal();
    dialog.querySelector('.plain').focus();
  }
  function cancelAnswer() {
    playSound('answerCancel');
    root.querySelector('dialog').close();
  }
  // 正解なら次の問へ。不正解か、最後の問に正解したら、実技試験を終える。
  function submitAnswer() {
    root.querySelector('dialog').close();
    const passed = solved(level, placed);
    if (!passed || isLastLevel()) onFinish(passed);
    else {
      playSound('puzzleNext');
      onNextStep(step + 1);
      paint(step + 1);
    }
  }

  // ---- 1問ぶんの画面を作る ----
  function paint(index) {
    resetPointers();
    observer.disconnect();
    placed.clear();
    step = index;
    level = levels[step];
    zoom = 1;
    offsetX = offsetY = 0;
    revealed = false;
    updateZoomEnabled();
    root.innerHTML = `<section class="puzzle">
      <header class="puzzle-heading" data-assemble>
        <strong>実技試験 <span>${step+1} / ${levels.length}</span></strong>
        <div class="puzzle-rules">すべての部屋を枠内に収め、間取りを正しく繋げなさい。</div>
        <div class="puzzle-actions">
          <button class="plain puzzle-reset">全部戻す</button><button class="primary puzzle-submit">解答する</button>
        </div>
      </header>
      <div class="puzzle-layout" data-assemble="late">
        <div class="plan-tray" aria-label="間取り図パーツ"></div>
        <div class="plan-space">
          <div class="plan-board" aria-label="間取り図"><div class="plan-layer"></div></div>
        </div>
      </div>
      <dialog aria-labelledby="answer-title">
        <h2 id="answer-title">この配置で解答しますか？</h2><p>間違えると不合格になりますが、この問からやり直せます。</p>
        <button class="plain">いいえ</button> <button class="primary">はい</button>
      </dialog>
    </section>`;
    root.querySelector('.puzzle-reset').onclick = resetPieces;
    root.querySelector('.puzzle-submit').onclick = confirmAnswer;
    root.querySelector('dialog .plain').onclick = cancelAnswer;
    root.querySelector('dialog .primary').onclick = submitAnswer;
    tray = root.querySelector('.plan-tray');
    space = root.querySelector('.plan-space');
    board = root.querySelector('.plan-board');
    layer = board.firstElementChild;
    board.classList.toggle('framed', hasCourtyard());
    // スマホの盤面の縦横比。枠の上下に使わない余白を作らないよう、問の形に合わせる。最終問題は拡大縮小するので正方形にする。
    const {mobileBoardMargin} = settings;
    board.style.setProperty('--board-ratio', hasCourtyard() ? 1 : (level.width + mobileBoardMargin) / (level.height + mobileBoardMargin));
    // 黒く塗るのは、パーツを置けそうに見えるところ。最終問題では中庭（本当の枠ではないほう）を塗る。
    const ground = hasCourtyard() ? level.courtyard : level.occupied;
    layer.style.setProperty('--cols', level.width);
    layer.style.setProperty('--rows', level.height);
    layer.innerHTML = `<svg class="plan-ground" viewBox="0 0 ${level.width} ${level.height}" aria-hidden="true"><path d="${floorplans.areaPath(ground)}"/></svg>`;
    for (const id of settings.order) {
      const plan = level.plans[id];
      if (!plan) continue;
      const slot = create('div', {className: 'plan-slot'}, planPieces.piece(id, plan), create('small', {textContent: plan.name}));
      slot.dataset.slot = id;
      slot.style.setProperty('--rows', plan.height);
      tray.append(slot);
    }
    board.addEventListener('wheel', onWheel, {passive: false});
    board.addEventListener('touchmove', onBoardTouchMove, {passive: false});
    tray.addEventListener('touchmove', onTrayTouchMove, {passive: false});
    observer.observe(board);
    observer.observe(tray);
    measure();
  }

  // page にパズルを出す。startStep の問（0始まり）から始め、次の問へ進むときに onNextStep(番号)、
  // 不正解か全問正解で終わると onFinish(合格したか) を呼ぶ。
  function mount(page, startStep, handlers) {
    root = page;
    ({onNextStep, onFinish} = handlers);
    observer = new ResizeObserver(measure);
    root.onpointerdown = onDown;
    root.onpointermove = onMove;
    root.onpointerup = onUp;
    root.onpointercancel = root.onlostpointercapture = onCancel;
    mobile.addEventListener('change', updateZoomHint);
    paint(startStep);
  }
  function unmount() {
    if (!root) return;
    mobile.removeEventListener('change', updateZoomHint);
    resetPointers();
    observer.disconnect();
    root.onpointerdown = root.onpointermove = root.onpointerup = root.onpointercancel = root.onlostpointercapture = null;
    root = null;
    $('.zoom-hint').hidden = true;
    updateFrameStatus();
  }
  // トビダース（spell-cast.js）が効く盤面。最終問題を開いていないか、もう使っていれば null。
  function boardToZoom() {
    return root && hasCourtyard() && !zoomEnabled ? board : null;
  }
  function enableZoom() {
    state.zoomUnlocked = true;
    if (root) updateZoomEnabled();
  }
  return {mount, unmount, boardToZoom, enableZoom};
})();
