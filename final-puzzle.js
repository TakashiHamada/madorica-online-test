const finalPuzzle = (() => {
  const {levels, settings, fits, connected}=floorplans;
  const allPlans=levels.flatMap(level=>Object.values(level.plans));
  const maxRows=Math.max(...allPlans.map(plan=>plan.height));
  const trayColumns=levels.map(level=>Math.max(...Object.values(level.plans).map(plan=>plan.width)));
  const mobile=matchMedia('(max-width:760px)');
  const frame=document.querySelector('.window');
  const grip=frame.querySelector('.puzzle-grip');
  const viewport=frame.querySelector('.viewport');
  const order=['D','C','G','B','H','A','F','E'];
  const furniture={
    sofa:'<rect width="1.2" height=".48" rx=".08"/><path d="M.12 .12h.96"/>',
    table:'<ellipse cx=".65" cy=".25" rx=".59" ry=".26"/>',
    bed:'<rect width="1.32" height=".6" rx=".04"/><path d="M.34 0v.6"/>',
    desk:'<path d="M0 0h1.25v.55H.85V.32H0z"/>',
    sink:'<rect width="1.3" height=".54"/><rect x=".13" y=".08" width=".44" height=".35" rx=".08"/><circle cx="1" cy=".27" r=".15"/>',
    entry:'<path d="M.2 .1h.9m-.9 .15h.9m-.9 .15h.9"/>',
    bath:'<rect width="1.25" height=".58" rx=".2"/><circle cx=".23" cy=".28" r=".06"/>'
  };
  let step=0, expansion=0;
  const placed=new Map();
  let root, board, layer, tray, base, resize, drag, swipe;
  let trayOffset=0;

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
    const plan=levels[step].plans[id];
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

  function resetWindow(){
    frame.classList.remove('puzzle-window');
    frame.style.removeProperty('width');
    frame.style.removeProperty('--window-growth');
    frame.style.removeProperty('--window-top-space');
    frame.style.removeProperty('--panel-side');
    frame.style.removeProperty('--panel-gap');
    frame.style.removeProperty('--tray-width');
  }
  function measureWindow(){
    resetWindow();
    const body=getComputedStyle(document.body);
    const available=document.body.clientWidth-parseFloat(body.paddingLeft)-parseFloat(body.paddingRight);
    const gap=settings.panelGap;
    const padding=gap*(mobile.matches?2:3);
    const heightBudget=viewport.clientHeight-root.querySelector('.puzzle header').offsetHeight-2*gap;
    const widthBudget=frame.clientWidth-padding;
    const trayRatio=mobile.matches?0:settings.trayWidthRatio;
    const side=mobile.matches?Math.min(widthBudget,heightBudget)/(1+settings.mobileFrameGrowth)
      :Math.min(widthBudget/(1+trayRatio),heightBudget);
    const trayWidth=side*trayRatio;
    const width=side+trayWidth+padding+frame.offsetWidth-frame.clientWidth;
    const extra=mobile.matches?side*settings.mobileFrameGrowth
      :Math.min(width*settings.maxExpansion,Math.max(0,(available-width)/2));
    // ウィンドウの外寸はパネル、トレイ、余白の合計で決める。
    frame.style.setProperty('--panel-gap',gap+'px');
    frame.style.setProperty('--panel-side',side+'px');
    frame.style.setProperty('--tray-width',trayWidth+'px');
    frame.style.width=width+'px';
    frame.classList.add('puzzle-window');
    base={width,side,extra,topSpace:Math.max(0,frame.offsetTop-parseFloat(body.paddingTop))};
  }
  function applyWindow(){
    const growth=base.extra*expansion;
    frame.style.setProperty('--window-growth',growth+'px');
    frame.style.setProperty('--window-top-space',base.topSpace+'px');
    frame.style.width=base.width+growth+'px';
    grip.setAttribute('aria-valuenow',Math.round(100*(1+growth/base.width)));
    grip.setAttribute('aria-valuemax',Math.round(100*(1+base.extra/base.width)));
  }
  function trayCellSize(){
    return mobile.matches?(tray.clientHeight-settings.mobileLabelSpace)/maxRows
      :(tray.firstElementChild.clientWidth-settings.trayTileInset)/trayColumns[step];
  }
  function drawBoard(){
    applyWindow();
    const level=levels[step];
    const unit=step===1?base.side/level.width
      :Math.min(settings.maxCell,base.side/(Math.max(level.width,level.height)+settings.boardMargin));
    board.classList.toggle('revealed',isRevealed());
    root.style.setProperty('--unit',unit+'px');
    const trayLimit=mobile.matches?Math.min(unit,settings.maxCell):settings.desktopTrayMaxCell;
    tray.style.setProperty('--unit',Math.min(trayLimit,trayCellSize())+'px');
  }

  function advanceStep(){
    step++;
    placed.clear();
    trayOffset=0;
    expansion=0;
    paint();
  }

  function closeAnswerDialog(){
    root.querySelector('.puzzle-answer-dialog').close();
  }

  function showAnswerDialog(title, detail, label, action, confirm=false){
    const dialog=root.querySelector('.puzzle-answer-dialog');
    const cancel=dialog.querySelector('.puzzle-answer-cancel');
    const accept=dialog.querySelector('.puzzle-answer-accept');
    dialog.querySelector('h2').textContent=title;
    dialog.querySelector('p').textContent=detail;
    cancel.hidden=!confirm;
    accept.textContent=label;
    accept.onclick=action;
    if(!dialog.open)dialog.showModal();
    (confirm?cancel:accept).focus();
  }

  function confirmAnswer(){
    showAnswerDialog('答え合わせ','この配置で答え合わせしますか？','はい',checkAnswer,true);
  }

  function checkAnswer(){
    const level=levels[step];
    let detail;
    if(placed.size!==order.length)detail='すべての間取りを配置してください。';
    else if(![...placed].every(([id,[col,row]])=>fits(level,placed,id,col,row))){
      detail='枠と図形に対する間取りの位置を見直してください。';
    }else if(!connected(level,placed))detail='部屋のつながりを見直してください。';
    if(detail){
      showAnswerDialog('不正解',detail,'配置に戻る',closeAnswerDialog);
      return;
    }
    const last=step===levels.length-1;
    showAnswerDialog('正解！',last?'大謎をクリアしました。':'ステップ1をクリアしました。',last?'クリア画面へ':'ステップ2へ',()=>{
      closeAnswerDialog();
      advanceStep();
    });
  }

  function paint(){
    cancelDrag();
    board=null;
    const second=step===1;
    frame.classList.toggle('puzzle-resizable',second);
    if(step===levels.length){
      resetWindow();
      root.innerHTML='<section class="puzzle-finish"><h2>大謎クリア</h2><button class="primary">もう一度挑戦する</button></section>';
      root.querySelector('button').onclick=()=>{step=0;expansion=0;paint();};
      return;
    }
    root.innerHTML=`<section class="puzzle">
      <header>
        <div class="puzzle-heading"><small>大謎　${step+1} / 2</small><div class="puzzle-actions">
          <button class="puzzle-reset" type="button">全部戻す</button><button class="puzzle-submit" type="button">答え合わせ</button>
        </div></div>
        <h2>この間取り図を図形に合わせてはめなさい</h2>
        ${second?'<div class="puzzle-feedback mobile-gesture">盤面を上下にスワイプして枠を調整</div>':''}
      </header>
      <div class="puzzle-layout"><div class="plan-tray" aria-label="間取り図パーツ"></div><div class="plan-board" aria-label="図形"><div class="plan-world"><div class="plan-layer"></div></div></div></div>
      <dialog class="puzzle-answer-dialog" aria-labelledby="puzzle-answer-title" aria-describedby="puzzle-answer-detail">
        <h2 id="puzzle-answer-title"></h2><p id="puzzle-answer-detail"></p>
        <div class="puzzle-answer-actions">
          <button class="plain puzzle-answer-cancel" type="button">いいえ</button>
          <button class="primary puzzle-answer-accept" type="button"></button>
        </div>
      </dialog>
    </section>`;
    const submit=root.querySelector('.puzzle-submit');
    submit.onclick=confirmAnswer;
    root.querySelector('.puzzle-answer-cancel').onclick=closeAnswerDialog;
    if(!second){
      const skip=document.createElement('button');
      skip.type='button';
      skip.className='puzzle-skip';
      skip.textContent='デバッグ用：ステップ2から開始';
      skip.onclick=advanceStep;
      submit.before(skip);
    }
    root.querySelector('.puzzle-reset').onclick=resetPlacements;
    tray=root.querySelector('.plan-tray');board=root.querySelector('.plan-board');
    const level=levels[step], world=board.querySelector('.plan-world');
    layer=world.firstElementChild;
    const ground=second?level.courtyard:level.occupied;
    const cells=Array.from(ground,cell=>cell.split(',').map(Number));
    world.style.setProperty('--cols',level.width);
    world.style.setProperty('--rows',level.height);
    layer.innerHTML=`<svg class="plan-ground" viewBox="0 0 ${level.width} ${level.height}" aria-hidden="true"><path d="${tilePath(cells)}"/></svg>`;
    board.classList.toggle('framed',second);
    for(const id of order){
      const plan=level.plans[id], slot=document.createElement('div');
      slot.className='plan-slot';
      slot.style.setProperty('--rows',plan.height);
      slot.innerHTML='<small>'+plan.name+'</small>';
      tray.append(slot);
      const el=piece(id);
      if(placed.has(id)){
        const [x,y]=placed.get(id);
        el.style.left='calc('+x+' * var(--unit))';el.style.top='calc('+y+' * var(--unit))';
        layer.append(el);
      }else slot.prepend(el);
    }
    if(!frame.classList.contains('puzzle-window'))measureWindow();
    drawBoard();
    if(mobile.matches)tray.scrollLeft=trayOffset;else tray.scrollTop=trayOffset;
  }
  function moveGhost(e){
    const level=levels[step], plan=level.plans[drag.id], bounds=layer.getBoundingClientRect();
    const width=bounds.width*plan.width/level.width, height=bounds.height*plan.height/level.height;
    drag.ghost.style.width=width+'px';
    drag.ghost.style.height=height+'px';
    drag.ghost.style.left=(e.clientX-width*drag.grabX)+'px';
    drag.ghost.style.top=(e.clientY-height*drag.grabY)+'px';
  }
  function cancelDrag(){
    if(drag){drag.ghost.remove();drag.source.style.visibility='';drag=null;}
    swipe=null;
  }
  function down(e){
    if(e.button!==0 || drag || swipe || resize || !board)return;
    const source=e.target.closest('.plan-piece');
    if(source){
      const id=source.dataset.plan,rect=source.getBoundingClientRect(),ghost=piece(id);
      ghost.classList.add('plan-ghost');
      document.body.append(ghost);
      drag={pointer:e.pointerId,id,source,ghost,grabX:(e.clientX-rect.left)/rect.width,grabY:(e.clientY-rect.top)/rect.height};
      source.style.visibility='hidden';
      moveGhost(e);
    }else if(step===1 && mobile.matches && board.contains(e.target)){
      swipe={pointer:e.pointerId,y:e.clientY,start:expansion};
    }else return;
    root.setPointerCapture(e.pointerId);
  }
  const clamp=value=>Math.min(1,Math.max(0,value));
  const isRevealed=()=>expansion>0;

  function returnPiece(id){
    placed.delete(id);
    const el=layer.querySelector(`[data-plan="${id}"]`);
    el.style.removeProperty('left');
    el.style.removeProperty('top');
    tray.children[order.indexOf(id)].prepend(el);
  }

  function resetPlacements(){
    cancelDrag();
    for(const id of placed.keys())returnPiece(id);
    tray.scrollTop=tray.scrollLeft=trayOffset=0;
  }

  function returnHiddenPieces(){
    if(step!==1 || isRevealed())return;
    const level=levels[step];
    for(const [id,[col,row]] of placed){
      if(fits(level,placed,id,col,row,level.courtyard))continue;
      returnPiece(id);
    }
  }

  function move(e){
    if(drag?.pointer===e.pointerId)moveGhost(e);
    if(swipe?.pointer===e.pointerId)setExpansion(swipe.start+(e.clientY-swipe.y)/settings.swipeDistance);
  }
  function up(e){
    if(swipe?.pointer===e.pointerId){move(e);swipe=null;return;}
    if(drag?.pointer!==e.pointerId)return;
    const {id,grabX,grabY}=drag;
    const level=levels[step], plan=level.plans[id], bounds=layer.getBoundingClientRect();
    // トレイと盤面の表示倍率が違っても、つかんだ位置をマスの単位で保つ。
    const x=(e.clientX-bounds.left)*level.width/bounds.width-grabX*plan.width;
    const y=(e.clientY-bounds.top)*level.height/bounds.height-grabY*plan.height;
    const col=Math.round(x),row=Math.round(y);
    const area=step===0?level.occupied:(isRevealed()?level.allCells:level.courtyard);
    const hit=document.elementFromPoint(e.clientX,e.clientY);
    const insidePanel=step===0 || layer.contains(hit);
    if(tray.contains(hit))placed.delete(id);
    else if(board.contains(hit) && insidePanel && Math.abs(x-col)<=settings.snapRadius && Math.abs(y-row)<=settings.snapRadius && fits(level,placed,id,col,row,area)){
      placed.set(id,[col,row]);
    }
    trayOffset=mobile.matches?tray.scrollLeft:tray.scrollTop;
    paint();
  }

  function setExpansion(value){
    expansion=clamp(value);
    drawBoard();
    returnHiddenPieces();
  }
  function resizeWindow(e){
    if(resize?.pointer!==e.pointerId)return;
    const dx=e.clientX-resize.x,dy=e.clientY-resize.y;
    setExpansion(resize.start+(Math.abs(dx)>=Math.abs(dy)?dx:dy)/base.extra);
  }
  grip.onpointerdown=e=>{
    if(e.button!==0 || !board || step!==1 || !base.extra || drag || resize)return;
    resize={pointer:e.pointerId,x:e.clientX,y:e.clientY,start:expansion};
    grip.setPointerCapture(e.pointerId);e.preventDefault();
  };
  grip.onpointermove=resizeWindow;
  grip.onpointerup=e=>{resizeWindow(e);resize=null;};
  grip.onlostpointercapture=()=>{resize=null;};
  grip.onkeydown=e=>{
    const change={ArrowRight:.1,ArrowDown:.1,ArrowLeft:-.1,ArrowUp:-.1,Home:-1,End:1}[e.key];
    if(change===undefined || !board || step!==1 || drag)return;
    e.preventDefault();setExpansion(expansion+change);
  };
  function onViewportResize(){
    if(!board)return;
    cancelDrag();resize=null;measureWindow();drawBoard();
  }
  function mount(page){
    root=page;
    root.onpointerdown=down;root.onpointermove=move;root.onpointerup=up;
    root.onpointercancel=root.onlostpointercapture=cancelDrag;
    window.addEventListener('resize',onViewportResize);
    paint();
  }
  function unmount(){
    if(!root)return;
    cancelDrag();
    if(board)trayOffset=mobile.matches?tray.scrollLeft:tray.scrollTop;
    window.removeEventListener('resize',onViewportResize);
    root.onpointerdown=root.onpointermove=root.onpointerup=root.onpointercancel=root.onlostpointercapture=null;
    frame.classList.remove('puzzle-resizable');
    resetWindow();
    board=layer=root=resize=null;
  }
  return {mount,unmount};
})();
