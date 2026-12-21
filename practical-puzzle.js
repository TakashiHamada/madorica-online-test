const practicalPuzzle = (() => {
  const {levels, settings, snapPosition, releasePosition, solved} = floorplans;
  const placed = new Map();
  const pointers = new Map();
  let root, board, layer, tray, observer, finish, stepChanged;
  let step, level, zoom, zoomEnabled, revealed, drag, pinch, pan;
  let offsetX = 0, offsetY = 0;

  // 家具は、隣り合う2マス（以下「2マス帯」）の長い辺を壁として、その内側に置く。
  // 座標は帯の中で、壁の中心線が v=0、壁に沿って u=0..2、部屋の奥へ v が増える。
  const wallItems={
    // [幅, 奥行き]。Madoris の配置物と同じ縦横比にしてある。
    sofa:[1.2,.48], bed:[1.32,.6], desk:[1.25,.55], kitchen:[1.3,.37], bath:[1,.4], washroom:[.5,.32]
  };
  function tilePath(cells){
    return cells.map(([x,y])=>'M'+x+' '+y+'h1v1h-1z').join('');
  }
  function edgeDrawing({x,y,side,type}){
    const [a,b,angle]={N:[x,y,0],E:[x+1,y,90],S:[x+1,y+1,180],W:[x,y+1,270]}[side];
    // この座標では辺が x=0..1、部屋の内側が +y。
    const wall=settings.wallThickness;
    let opening='';
    if(type==='entry'){
      // 玄関は Madoris の出口と同じ両開き戸で、家の外へ開く。
      const width=settings.entryWidth;
      opening=`<g transform="translate(${(1-width)/2} 0)">${planParts.doubleDoor(width,wall,-1)}</g>`;
    }else if(type==='door'){
      // 扉は隣の部屋と重なって1枚になるので、弧は東・南の辺を持つ側だけが描く。
      const width=settings.doorWidth;
      opening=`<g transform="translate(${(1-width)/2} 0)">${planParts.door(width,wall,side==='E'||side==='S'?1:0)}</g>`;
    }
    return {
      wall:`<path transform="translate(${a} ${b}) rotate(${angle})" d="M0 0H1"/>`,
      opening:opening && `<g transform="translate(${a} ${b}) rotate(${angle})">${opening}</g>`
    };
  }
  // 壁のままの辺に面した2マス帯を、北・南・西・東の順に探す。
  function wallBands(plan){
    const has=(x,y)=>plan.cells.some(([a,b])=>a===x && b===y);
    const isWall=(x,y,side)=>plan.edges.some(edge=>edge.x===x && edge.y===y && edge.side===side && edge.type==='wall');
    const bands=[];
    for(const side of ['N','S','W','E']){
      for(const [x,y] of plan.cells){
        const horizontal=side==='N'||side==='S';
        const [nx,ny]=horizontal?[x+1,y]:[x,y+1];
        if(!has(nx,ny) || !isWall(x,y,side) || !isWall(nx,ny,side))continue;
        const transform={N:`translate(${x} ${y})`, S:`translate(${x+2} ${y+1}) rotate(180)`,
          W:`translate(${x} ${y+2}) rotate(-90)`, E:`translate(${x+1} ${y}) rotate(90)`}[side];
        bands.push({cells:[[x,y],[nx,ny]], transform});
      }
    }
    return bands;
  }
  function furnitureDrawing(plan){
    const bands=wallBands(plan), used=new Set(), half=settings.wallThickness/2;
    // 他の家具とマスが重ならない帯だけを使う。見つからなければ描かずに知らせる（重ねて描かない）。
    const free=name=>{
      const band=bands.find(band=>!band.cells.some(cell=>used.has(cell.join())));
      if(!band){console.warn('家具を置ける壁がありません:',plan.name,name);return null;}
      band.cells.forEach(cell=>used.add(cell.join()));
      return band;
    };
    // 配列で書いた家具（浴槽と洗面台など）は、1本の帯に左から並べる。
    return plan.furniture.map(name=>{
      const group=[].concat(name);
      if(group.every(item=>item in wallItems)){
        const band=free(name);
        if(!band)return '';
        const gap=.06, total=group.reduce((sum,item)=>sum+wallItems[item][0],0)+gap*(group.length-1);
        let u=(2-total)/2;
        const drawing=group.map(item=>{
          const [width,depth]=wallItems[item];
          let figure=planParts[item](u,half,width,depth);
          // 机には、机に向かう椅子を添える。
          if(item==='desk')figure+=`<g transform="rotate(180 ${u+.42} ${half+.43})">${planParts.chair(u+.31,half+.33,.22,.2)}</g>`;
          u+=width+gap;
          return figure;
        }).join('');
        return `<g transform="${band.transform}">${drawing}</g>`;
      }
      if(name==='table'){
        // 食堂のテーブルと、向かい合う2脚ずつの椅子（Madoris の2つ並び椅子）。
        const band=free(name);
        if(!band)return '';
        const chairs=[.6,1.2].map(u=>planParts.chair(u,.08,.2,.18)+
          `<g transform="rotate(180 ${u+.1} .83)">${planParts.chair(u,.74,.2,.18)}</g>`).join('');
        return `<g transform="${band.transform}">${planParts.table(.45,.28,1.1,.44)}${chairs}</g>`;
      }
      if(name==='underfloor'){
        // 床下収納は、家具の無いマスの真ん中へ。
        const size=.26;
        const cell=plan.cells.find(cell=>!used.has(cell.join()));
        if(cell)return planParts.underfloor(cell[0]+.5-size/2,cell[1]+.5-size/2,size,size);
        console.warn('床下収納を置く空きマスがありません:',plan.name);
        return '';
      }
      return '';
    }).join('');
  }
  function piece(id){
    const plan=level.plans[id];
    const edges=plan.edges.map(edgeDrawing);
    const el=document.createElement('div');
    el.className='plan-piece';
    el.dataset.plan=id;
    el.style.setProperty('--cols',plan.width);
    el.style.setProperty('--rows',plan.height);
    el.setAttribute('role','img');
    el.setAttribute('aria-label',plan.name);
    // 床（つかむ当たり判定を兼ねる）→家具→壁→開口の順に重ねる。開口は壁の上を紙色で抜く。
    el.innerHTML=`<svg viewBox="0 0 ${plan.width} ${plan.height}" aria-hidden="true"><path class="plan-fill" d="${tilePath(plan.cells)}"/>${furnitureDrawing(plan)}<g class="plan-wall" stroke-width="${settings.wallThickness}">${edges.map(edge=>edge.wall).join('')}</g>${edges.map(edge=>edge.opening).join('')}</svg>`;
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
  // 今離したらどうなるか。盤面の上なら、嵌るマス（置けなければ null）も返す。
  function dropTarget(event) {
    const {id, grabX, grabY} = drag;
    const plan = level.plans[id], bounds = layer.getBoundingClientRect();
    // 盤面とトレイで倍率が異なっても、つかんだ位置は同じマスに保つ。
    const x = (event.clientX - bounds.left) * level.width / bounds.width - grabX * plan.width;
    const y = (event.clientY - bounds.top) * level.height / bounds.height - grabY * plan.height;
    const area = !level.courtyard.size ? level.occupied : revealed ? level.allCells : level.courtyard;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const onBoard = board.contains(hit);
    return {hit, onBoard, x, y, position: onBoard ? snapPosition(level, placed, id, x, y, area) : null};
  }
  // 嵌る位置があるときだけ、そこに掴んでいるパーツの形の影を出し、掴んでいるパーツも縁取る。
  function showShadow(event) {
    const {position} = dropTarget(event);
    drag.shadow.hidden = !position;
    drag.ghost.classList.toggle('placeable', !!position);
    if (!position) {
      if (drag.shown && drag.shown.hiddenAt === null) drag.shown.hiddenAt = event.timeStamp;
      return;
    }
    drag.shown = {position, hiddenAt:null};
    drag.shadow.style.left = 'calc(' + position[0] + ' * var(--unit))';
    drag.shadow.style.top = 'calc(' + position[1] + ' * var(--unit))';
  }
  function shadowOf(id) {
    const plan = level.plans[id];
    const el = document.createElement('div');
    el.className = 'plan-shadow';
    el.hidden = true;
    el.style.setProperty('--cols', plan.width);
    el.style.setProperty('--rows', plan.height);
    // 縁はマスの境目に引かず、パーツの外周（plan.edges は他の部屋に面した辺＝外周）だけに引く。
    const outline = plan.edges.map(({x, y, side}) => ({N:`M${x} ${y}h1`, E:`M${x+1} ${y}v1`, S:`M${x} ${y+1}h1`, W:`M${x} ${y}v1`})[side]).join('');
    el.innerHTML = `<svg viewBox="0 0 ${plan.width} ${plan.height}" aria-hidden="true"><path class="plan-shadow-fill" d="${tilePath(plan.cells)}"/><path class="plan-shadow-line" d="${outline}"/></svg>`;
    return el;
  }
  function cancelDrag() {
    if (!drag) return;
    drag.ghost.remove();
    drag.shadow.remove();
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
    const base = level.courtyard.size ? side / settings.framedViewCells : Math.min(settings.maxCell, side / (span + settings.boardMargin));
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
    tray.querySelectorAll('.plan-slot').forEach(placeLabel);
    drawBoard();
  }
  function zoomTo(value) {
    if (!zoomEnabled) return;
    zoom = Math.max(settings.minZoom, Math.min(settings.maxZoom, value));
    // 一度見つけた外枠は拡大し直しても使える。
    if (level.courtyard.size) {
      if (zoom <= floorplans.revealZoom(level)) revealed = true;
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
      const shadow = shadowOf(id);
      layer.append(shadow);
      drag = {id, source, ghost, shadow, shown:null, grabX:(event.clientX-rect.left)/rect.width, grabY:(event.clientY-rect.top)/rect.height};
      source.style.visibility = 'hidden';
      moveGhost(event);
      showShadow(event);
    } else {
      pan = {x:event.clientX-offsetX, y:event.clientY-offsetY};
    }
  }
  function move(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, event);
    if (pinch) zoomTo(pinch.zoom * (distance() / pinch.distance) ** settings.pinchRate);
    else if (drag) {
      moveGhost(event);
      showShadow(event);
    }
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
    const {id, source, shown} = drag;
    const target = dropTarget(event), {hit, onBoard} = target;
    const position = releasePosition(shown, target, event.timeStamp);
    cancelDrag();
    if (tray.contains(hit)) {
      // トレイの中で動かしただけのときは鳴らさない。
      if (placed.has(id)) playSound('pieceReturned');
      returnPiece(id, source);
    }
    else if (position) {
      const [col, row] = position;
      placed.set(id, position);
      source.style.left = 'calc(' + col + ' * var(--unit))';
      source.style.top = 'calc(' + row + ' * var(--unit))';
      layer.append(source);
      placeLabel(tray.querySelector('[data-slot="' + id + '"]'));
      playSound('piecePlaced');
    }
    // 盤面に落としたのに置けなかったときは、元の場所に戻る。
    else if (onBoard) playSound('pieceBlocked');
  }
  // トレイの部屋名が、パーツからはみ出て描かれた図（外へ開く玄関の扉など）と重なるときは、
  // 重なった図と反対の側へ、重ならなくなるまで横にずらす。実際の表示位置を測って決める。
  function placeLabel(slot) {
    const label = slot.querySelector('small');
    label.style.removeProperty('translate');
    const svg = slot.querySelector('.plan-piece svg');
    if (!svg) return;
    const box = label.getBoundingClientRect();
    const hits = Array.from(svg.querySelectorAll('path, rect'), shape => shape.getBoundingClientRect())
      .filter(rect => rect.left < box.right && rect.right > box.left && rect.top < box.bottom && rect.bottom > box.top);
    if (!hits.length) return;
    const left = Math.min(...hits.map(rect => rect.left)), right = Math.max(...hits.map(rect => rect.right));
    const shift = (left + right) / 2 < (box.left + box.right) / 2
      ? right - box.left + settings.trayLabelGap
      : left - box.right - settings.trayLabelGap;
    label.style.translate = shift + 'px';
  }
  function returnPiece(id, source) {
    placed.delete(id);
    source.style.removeProperty('left');
    source.style.removeProperty('top');
    const slot = tray.querySelector('[data-slot="' + id + '"]');
    slot.prepend(source);
    placeLabel(slot);
  }
  function confirmAnswer() {
    playSound('puzzleConfirm');
    const dialog = root.querySelector('dialog');
    dialog.showModal();
    dialog.querySelector('.plain').focus();
  }
  function submitAnswer() {
    root.querySelector('dialog').close();
    const passed = solved(level, placed);
    if (!passed || step === levels.length - 1) finish(passed);
    else {
      playSound('puzzleNext');
      paint(step + 1);
    }
  }
  const magicText = text => `<span class="magic">${text}</span>`;
  // 右下の欄。トビダースを覚えるまでは同期に送る魔法文字、覚えた後はズーム率を出す。
  function updateFrameStatus() {
    const status = document.querySelector('.frame-status');
    status.hidden = !root || !level.courtyard.size;
    if (status.hidden) status.replaceChildren();
    else if (!state.learnedSpells.has('expand')) status.innerHTML = magicText(game.magic.expand[0]);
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
    updateFrameStatus();
    // トビダースは覚えた時点で効く。使うボタンや−／＋は出さず、ホイールとピンチだけで拡大縮小する。
    if (!state.learnedSpells.has('expand') || zoomEnabled) return;
    zoomEnabled = true;
    updateZoomHint();
    measure();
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
      <header class="puzzle-heading" data-assemble>
        <strong>実技試験 <span>${step+1} / ${levels.length}</span></strong>
        <div class="puzzle-rules">枠内に収めること<br>間取りがちゃんと繋がるようにすること</div>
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
    root.querySelector('.puzzle-submit').onclick = confirmAnswer;
    root.querySelector('dialog .plain').onclick = () => {
      playSound('answerCancel');
      root.querySelector('dialog').close();
    };
    root.querySelector('dialog .primary').onclick = submitAnswer;
    root.querySelector('.puzzle-reset').onclick = () => {
      if (placed.size) playSound('puzzleReset');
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
    observer.disconnect();
    root.onpointerdown = root.onpointermove = root.onpointerup = root.onpointercancel = root.onlostpointercapture = null;
    root = board = tray = layer = stepChanged = null;
    updateFrameStatus();
  }
  return {mount, unmount, updateAction};
})();
