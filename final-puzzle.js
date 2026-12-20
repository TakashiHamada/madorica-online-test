const finalPuzzle = (() => {
  const {levels, settings, fits, solved} = floorplans;
  const placed = new Map();
  const pointers = new Map();
  let root, board, layer, tray, observer, finish, stepChanged;
  let step, level, zoom, zoomEnabled, revealed, drag, pinch, pan;
  let offsetX = 0, offsetY = 0;

  const furniture={
    sofa:'<rect width="1.2" height=".48" rx=".08"/><path d="M.12 .12h.96"/>',
    table:'<ellipse cx=".65" cy=".25" rx=".59" ry=".26"/>',
    bed:'<rect width="1.32" height=".6" rx=".04"/><path d="M.34 0v.6"/>',
    desk:'<path d="M0 0h1.25v.55H.85V.32H0z"/>',
    sink:'<rect width="1.3" height=".54"/><rect x=".13" y=".08" width=".44" height=".35" rx=".08"/><circle cx="1" cy=".27" r=".15"/>',
    entry:'<path d="M.2 .1h.9m-.9 .15h.9m-.9 .15h.9"/>',
    bath:'<rect width="1.25" height=".58" rx=".2"/><circle cx=".23" cy=".28" r=".06"/>'
  };
  function tilePath(cells){
    return cells.map(([x,y])=>'M'+x+' '+y+'h1v1h-1z').join('');
  }
  function edgeDrawing({x,y,side,type}){
    const transform={N:[x,y,0],E:[x+1,y,90],S:[x+1,y+1,180],W:[x,y+1,270]}[side];
    const [a,b,angle]=transform;
    const opening=type!=='wall';
    let paths='<path class="plan-wall" d="'+(opening?'M0 0h.18 M.82 0H1':'M0 0H1')+'"/>';
    if(type==='entry' || (opening && (side==='E'||side==='S'))){
      paths+='<path class="plan-door" d="M.18 0v.64 M.18 .64A.64 .64 0 0 0 .82 0"/>';
    }
    if(type==='entry')paths+='<path class="entry-sill" d="M.18 .06h.64 M.18 .14h.64"/>';
    return '<g transform="translate('+a+' '+b+') rotate('+angle+')">'+paths+'</g>';
  }
  function piece(id){
    const plan=level.plans[id];
    const horizontal=plan.cells.find(([x,y])=>plan.cells.some(([a,b])=>a===x+1 && b===y));
    const [fx,fy]=horizontal || plan.cells[0];
    const furniturePosition=horizontal ? `translate(${fx+.34} ${fy+.24})` : `translate(${fx+.76} ${fy+.34}) rotate(90)`;
    const el=document.createElement('div');
    el.className='plan-piece';
    el.dataset.plan=id;
    el.style.setProperty('--cols',plan.width);
    el.style.setProperty('--rows',plan.height);
    el.setAttribute('role','img');
    el.setAttribute('aria-label',plan.name);
    el.innerHTML=`<svg viewBox="0 0 ${plan.width} ${plan.height}" aria-hidden="true"><path class="plan-fill" fill="${plan.tint}" d="${tilePath(plan.cells)}"/><g class="plan-furniture" transform="${furniturePosition}">${furniture[plan.furniture]}</g>${plan.edges.map(edgeDrawing).join('')}</svg>`;
    return el;
  }

  function moveGhost(e){
    const plan=level.plans[drag.id], bounds=layer.getBoundingClientRect();
    const width=bounds.width*plan.width/level.width, height=bounds.height*plan.height/level.height;
    drag.ghost.style.width=width+'px';
    drag.ghost.style.height=height+'px';
    drag.ghost.style.left=(e.clientX-width*drag.grabX)+'px';
    drag.ghost.style.top=(e.clientY-height*drag.grabY)+'px';
  }
  function cancelDrag() {
    if (!drag) return;
    drag.ghost.remove();
    drag.source.style.visibility = '';
    drag = null;
  }
  function resetPointers() {
    cancelDrag();
    pointers.clear();
    pinch = pan = null;
  }
  function drawBoard() {
    const side = Math.min(board.clientWidth, board.clientHeight);
    const span = Math.max(level.width, level.height);
    const base = level.courtyard.size ? side / span : Math.min(settings.maxCell, side / (span + settings.boardMargin));
    const unit = base * zoom;
    const limitX = Math.max(0, (unit * level.width - board.clientWidth) / 2);
    const limitY = Math.max(0, (unit * level.height - board.clientHeight) / 2);
    offsetX = Math.min(limitX, Math.max(-limitX, offsetX));
    offsetY = Math.min(limitY, Math.max(-limitY, offsetY));
    layer.style.translate = offsetX + 'px ' + offsetY + 'px';
    board.style.setProperty('--unit', unit + 'px');
    board.classList.toggle('revealed', revealed);
  }
  function measure() {
    // 別のタブを見ていて盤面が隠れている間は測らない。大きさ0で測ると移動した位置が中央に戻る。
    if (!board.clientWidth) return;
    const plans = Object.values(level.plans);
    const maxRows = Math.max(...plans.map(plan => plan.height));
    const maxCols = Math.max(...plans.map(plan => plan.width));
    const horizontalTray = getComputedStyle(tray).display === 'flex' && getComputedStyle(tray).flexDirection === 'row';
    const available = horizontalTray
      ? (tray.clientHeight - settings.mobileLabelSpace) / maxRows
      : (tray.firstElementChild.clientWidth - settings.trayTileInset) / maxCols;
    tray.style.setProperty('--unit', Math.min(settings.trayMaxCell, available) + 'px');
    drawBoard();
  }
  function zoomTo(value) {
    if (!zoomEnabled) return;
    zoom = Math.max(settings.minZoom, Math.min(settings.maxZoom, value));
    // 一度見つけた外枠は拡大し直しても使える。
    if (level.courtyard.size) {
      if (zoom <= settings.revealZoom) revealed = true;
      updateFrameStatus();
    }
    drawBoard();
  }
  function wheel(event) {
    event.preventDefault();
    if (!drag && !pinch && event.deltaY) zoomTo(zoom * settings.wheelStep ** -Math.sign(event.deltaY));
  }
  function distance() {
    const [a,b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  function down(event) {
    if (event.button !== 0 || pointers.size >= 2) return;
    const source = event.target.closest('.plan-piece');
    const onBoard = board.contains(event.target);
    if (!onBoard && !source) return;
    if (pointers.size && (!onBoard || (drag && tray.contains(drag.source)))) return;
    pointers.set(event.pointerId, event);
    root.setPointerCapture(event.pointerId);
    if (pointers.size === 2) {
      cancelDrag();
      pan = null;
      pinch = {distance: Math.max(1, distance()), zoom};
    } else if (source) {
      const id = source.dataset.plan;
      const rect = source.getBoundingClientRect();
      const ghost = piece(id);
      ghost.classList.add('plan-ghost');
      document.body.append(ghost);
      drag = {id, source, ghost, grabX:(event.clientX-rect.left)/rect.width, grabY:(event.clientY-rect.top)/rect.height};
      source.style.visibility = 'hidden';
      moveGhost(event);
    } else {
      pan = {x:event.clientX-offsetX, y:event.clientY-offsetY};
    }
  }
  function move(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, event);
    if (pinch) zoomTo(pinch.zoom * distance() / pinch.distance);
    else if (drag) moveGhost(event);
    else if (pan) {
      offsetX = event.clientX - pan.x;
      offsetY = event.clientY - pan.y;
      drawBoard();
    }
  }
  function up(event) {
    if (!pointers.delete(event.pointerId)) return;
    pinch = pan = null;
    if (!drag) return;
    const {id, source, grabX, grabY} = drag;
    const plan = level.plans[id], bounds = layer.getBoundingClientRect();
    // 盤面とトレイで倍率が異なっても、つかんだ位置は同じマスに保つ。
    const x = (event.clientX - bounds.left) * level.width / bounds.width - grabX * plan.width;
    const y = (event.clientY - bounds.top) * level.height / bounds.height - grabY * plan.height;
    const col = Math.round(x), row = Math.round(y);
    const area = !level.courtyard.size ? level.occupied : revealed ? level.allCells : level.courtyard;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    cancelDrag();
    if (tray.contains(hit)) returnPiece(id, source);
    else if (board.contains(hit) && Math.abs(x-col) <= settings.snapRadius && Math.abs(y-row) <= settings.snapRadius
      && fits(level, placed, id, col, row, area)) {
      placed.set(id, [col,row]);
      source.style.left = 'calc(' + col + ' * var(--unit))';
      source.style.top = 'calc(' + row + ' * var(--unit))';
      layer.append(source);
    }
  }
  function returnPiece(id, source) {
    placed.delete(id);
    source.style.removeProperty('left');
    source.style.removeProperty('top');
    tray.querySelector('[data-slot="' + id + '"]').prepend(source);
  }
  function confirmAnswer() {
    const dialog = root.querySelector('dialog');
    dialog.showModal();
    dialog.querySelector('.plain').focus();
  }
  function submitAnswer() {
    root.querySelector('dialog').close();
    const passed = solved(level, placed);
    if (!passed || step === levels.length - 1) finish(passed);
    else paint(step + 1);
  }
  // 右下の欄。トビダースを覚えるまでは同期に送る魔法文字、覚えた後はズーム率を出す。
  function updateFrameStatus() {
    const status = document.querySelector('.frame-status');
    status.hidden = !root || !level.courtyard.size;
    if (status.hidden) status.replaceChildren();
    else if (!learnedSpells.has('expand')) status.innerHTML = magicText(game.magic.expand[0]);
    else status.textContent = Math.round(zoom * 100) + '%';
  }
  function updateZoomHint() {
    const hint = document.querySelector('.zoom-hint');
    hint.hidden = !level.courtyard.size || !zoomEnabled;
    const method = mobile.matches ? 'pinch' : 'wheel';
    hint.innerHTML = hint.hidden ? '' : magicText(game.magic.zoom[method][0]);
  }
  function updateAction() {
    if (!root || !level.courtyard.size) return;
    const action = root.querySelector('.frame-action');
    updateFrameStatus();
    // トビダースは覚えた時点で効く。使うボタンや−／＋は出さず、ホイールとピンチだけで拡大縮小する。
    const learned = learnedSpells.has('expand');
    action.hidden = learned;
    if (learned) {
      if (zoomEnabled) return;
      zoomEnabled = true;
      action.replaceChildren();
      updateZoomHint();
      measure();
    } else {
      action.innerHTML = '<button class="plain">同期に相談する</button>';
      action.firstElementChild.onclick = () => consultFriends('expand');
    }
  }
  function paint(index) {
    resetPointers();
    observer.disconnect();
    placed.clear();
    step = index;
    level = levels[step];
    stepChanged?.(step);
    // ホイールとピンチでの拡大縮小は、問３でトビダースを覚えてからだけ（覚えると updateAction で有効になる）。問１・２は常に等倍。
    zoomEnabled = false;
    updateZoomHint();
    zoom = 1;
    offsetX = offsetY = 0;
    updateFrameStatus();
    revealed = false;
    root.innerHTML = `<section class="puzzle">
      <header class="puzzle-heading">
        <strong>実技試験 <span>${step+1} / ${levels.length}</span></strong>
        <div class="puzzle-rules">枠内に収めること<br>間取りがちゃんと繋がるようにすること</div>
        <div class="puzzle-actions">
          <button class="plain puzzle-reset">全部戻す</button><button class="primary puzzle-submit">解答する</button>
        </div>
      </header>
      ${level.courtyard.size ? '<div class="frame-action"></div>' : ''}
      <div class="puzzle-layout">
        <div class="plan-tray" aria-label="間取り図パーツ"></div>
        <div class="plan-space">
          <div class="plan-board" aria-label="間取り図"><div class="plan-layer"></div></div>
        </div>
      </div>
      <dialog aria-labelledby="answer-title">
        <h2 id="answer-title">この配置で解答しますか？</h2><p>間違えると実技試験は終了します。</p>
        <button class="plain">いいえ</button> <button class="primary">はい</button>
      </dialog>
    </section>`;
    root.querySelector('.puzzle-submit').onclick = confirmAnswer;
    root.querySelector('dialog .plain').onclick = () => root.querySelector('dialog').close();
    root.querySelector('dialog .primary').onclick = submitAnswer;
    root.querySelector('.puzzle-reset').onclick = () => {
      resetPointers();
      for (const id of placed.keys()) returnPiece(id, layer.querySelector('[data-plan="' + id + '"]'));
      tray.scrollTop = tray.scrollLeft = 0;
    };
    tray = root.querySelector('.plan-tray');
    board = root.querySelector('.plan-board');
    layer = board.firstElementChild;
    const framed = level.courtyard.size > 0;
    board.classList.toggle('framed', framed);
    const ground = framed ? level.courtyard : level.occupied;
    layer.style.setProperty('--cols', level.width);
    layer.style.setProperty('--rows', level.height);
    layer.innerHTML = `<svg class="plan-ground" viewBox="0 0 ${level.width} ${level.height}" aria-hidden="true"><path d="${floorplans.areaPath(ground)}"/></svg>`;
    for (const id of settings.order) {
      const plan = level.plans[id];
      if (!plan) continue;
      const slot = document.createElement('div');
      slot.className = 'plan-slot';
      slot.dataset.slot = id;
      slot.style.setProperty('--rows', plan.height);
      slot.innerHTML = '<small>' + plan.name + '</small>';
      slot.prepend(piece(id));
      tray.append(slot);
    }
    updateAction();
    board.addEventListener('wheel', wheel, {passive:false});
    observer.observe(board);
    observer.observe(tray);
    measure();
  }
  // startStep は途中開始用（0始まり）。onStep は問が切り替わるたびに番号を受け取る。
  function mount(page, onFinish, startStep = 0, onStep) {
    root = page;
    finish = onFinish;
    stepChanged = onStep;
    observer = new ResizeObserver(measure);
    root.onpointerdown = down;
    root.onpointermove = move;
    root.onpointerup = up;
    root.onpointercancel = root.onlostpointercapture = event => {
      if (pointers.has(event.pointerId)) resetPointers();
    };
    mobile.addEventListener('change', updateZoomHint);
    paint(startStep);
  }
  function unmount() {
    if (!root) return;
    mobile.removeEventListener('change', updateZoomHint);
    document.querySelector('.zoom-hint').hidden = true;
    resetPointers();
    root = null;
    updateFrameStatus();
    observer.disconnect();
    root.onpointerdown = root.onpointermove = root.onpointerup = root.onpointercancel = root.onlostpointercapture = null;
    root = board = tray = layer = stepChanged = null;
  }
  return {mount, unmount, updateAction};
})();
