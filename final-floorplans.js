// 同じ文字のマスが1枚のパーツ。扉の座標は、そのマスから開口する方角を表す。
const floorplans = (() => {
  // 部屋名と、置く家具（plan-parts.js の部品名）。印刷シートに合わせて色は付けず、家具で見分ける。
  // 玄関は家具の代わりに、出入口の両開き戸が目印になる。[[a, b]] と書いた家具は、同じ壁に並べて置く。
  const rooms = {
    A: ['居間', ['sofa']], B: ['食堂', ['table']],
    C: ['寝室', ['bed']], D: ['書斎', ['desk']],
    E: ['台所', ['kitchen', 'underfloor']], F: ['子ども室', ['bed']],
    G: ['玄関', []], H: ['浴室', [['bath', 'washroom']]]
  };
  const directions = { N:[0,-1], E:[1,0], S:[0,1], W:[-1,0] };
  const opposite = { N:'S', E:'W', S:'N', W:'E' };
  const settings = {
    // ズームの速さ。wheelStep はホイール1回ぶんの倍率、pinchRate は指の開き具合に対する効き（1で指と同じだけ、小さいほど遅い）。
    minZoom:.55, maxZoom:2.2, wheelStep:1.02, pinchRate:.3,
    // はめ込みの許容範囲（マス）。落とした位置から縦横それぞれこの距離までのマス目で、置ける一番近い位置へ吸着する。
    // .5 で四捨五入した1か所だけ。大きくするほど合わせやすいが、運ぶ途中で離したときも近くに嵌りやすくなる。
    snapRadius:.75,
    // 離す瞬間の手ブレの救済。嵌る影（オレンジ）が消えてから releaseGrace ミリ秒以内で、
    // 影の位置から縦横それぞれ releaseRadius マス以内なら、消える直前の影の位置に嵌める。
    releaseGrace:200, releaseRadius:1.25,
    // 実技3の盤面。等倍で一辺に映すマス数（枠の一辺より少ないので、白が画面の外まで続いて見える）と、
    // 枠の一辺が盤面のこの割合以下まで縮んだら外の黒が見えた（外枠を見つけた）ことにする割合。
    framedViewCells:9, revealFill:.96,
    boardMargin:1.4, maxCell:70, trayMaxCell:42, trayTileInset:16, mobileLabelSpace:32,
    // トレイの部屋名を、パーツからはみ出た図（外へ開く玄関の扉など）から横にずらすときに空ける間隔（px）。
    trayLabelGap:4,
    // パーツの見た目（1マス＝1）。壁厚・扉の開口幅・玄関の両開き戸の開口幅。
    // 印刷シートの比率は壁厚 .056・扉 .17（タイル45mmに対し2.5mm・7.5mm）。ここは画面で
    // 扉の繋がりを読み取れるよう、壁を太く、扉を広くしてある。
    wallThickness:.09, doorWidth:.36, entryWidth:.6,
    order:['D','C','G','B','H','A','F','E']
  };
  const designs = [
    {
      map:['AACC','AACC','GGEE','GGEE'],
      doors:[[1,0,'E'],[0,1,'S'],[3,1,'S']],
      entrance:[0,3,'S']
    },
    {
      map:['AAABBBCC ', 'AABBBCCC ', ' DDDEEEFF', ' DDEEEFFF', ' GG    HH', ' GG    HH'],
      doors:[[2,0,'E'],[5,0,'E'],[1,1,'S'],[3,2,'E'],[5,3,'E'],[1,3,'S'],[8,3,'S']],
      entrance:[1,5,'S']
    },
    {
      // 黒い39マスの中庭に対し、周囲の白い82マスを全パーツで埋める。
      map:[
        'AAAABBBCCCC',
        'AAAABBBCCCC',
        'AAAA...CCCC',
        'GGGG...HHHH',
        'GGG.....HHH',
        'GG.......HH',
        'DD.......FF',
        'DD.......FF',
        'DD.......FF',
        'DDDDEEEFFFF',
        'DDDDEEEFFFF'
      ],
      doors:[[3,0,'E'],[6,0,'E'],[0,2,'S'],[10,2,'S'],[0,5,'S'],[10,5,'S'],[3,10,'E'],[6,10,'E']],
      entrance:[0,4,'W']
    }
  ];
  const key = (x,y)=>x+','+y;
  function build(design) {
    const {map}=design, occupied=new Set(), courtyard=new Set(), plans={};
    const roomAt=(x,y)=>map[y]?.[x]?.trim();
    map.forEach((line,y)=>Array.from(line).forEach((cell,x)=>{
      if(cell==='.')courtyard.add(key(x,y));
    }));
    for(const [id,[name,furniture]] of Object.entries(rooms)){
      const coords=[];
      map.forEach((line,y)=>Array.from(line).forEach((cell,x)=>{
        if(cell===id){coords.push([x,y]);occupied.add(key(x,y));}
      }));
      if(!coords.length)continue;
      const xs=coords.map(([x])=>x), ys=coords.map(([,y])=>y);
      const left=Math.min(...xs), top=Math.min(...ys);
      plans[id]={name,furniture,width:Math.max(...xs)-left+1,height:Math.max(...ys)-top+1,
        cells:coords.map(([x,y])=>[x-left,y-top]), edges:[]};
      for(const [x,y] of coords){
        for(const [side,[dx,dy]] of Object.entries(directions)){
          if(roomAt(x+dx,y+dy)===id)continue;
          const entrance=design.entrance.join() === [x,y,side].join();
          const door=design.doors.some(([a,b,d])=>(a===x && b===y && d===side) ||
            (a===x+dx && b===y+dy && d===opposite[side]));
          plans[id].edges.push({x:x-left,y:y-top,side,type:entrance?'entry':door?'door':'wall'});
        }
      }
    }
    function outside(x,y){
      return !roomAt(x,y);
    }
    return {plans, occupied, courtyard, allCells:new Set([...occupied,...courtyard]), outside,
      width:map[0].length, height:map.length};
  }
  function fits(level,placed,id,col,row,area=level.occupied){
    const taken=new Set();
    for(const [other,[left,top]] of placed){
      if(other!==id)for(const [x,y] of level.plans[other].cells)taken.add(key(left+x,top+y));
    }
    return level.plans[id].cells.every(([x,y])=>{
      const cell=key(col+x,row+y);
      return area.has(cell) && !taken.has(cell);
    });
  }
  // (x, y) はパーツ左上のマス座標（小数）。縦横とも radius 以内で置けるマス目のうち一番近いものを返し、無ければ null。
  function snapPosition(level,placed,id,x,y,area=level.occupied,radius=settings.snapRadius){
    let best=null, bestDistance=Infinity;
    for(let row=Math.ceil(y-radius);row<=Math.floor(y+radius);row++){
      for(let col=Math.ceil(x-radius);col<=Math.floor(x+radius);col++){
        const distance=Math.hypot(col-x,row-y);
        if(distance<bestDistance && fits(level,placed,id,col,row,area)){
          best=[col+0,row+0]; // Math.ceil(-.5) などが返す -0 を 0 にそろえる。
          bestDistance=distance;
        }
      }
    }
    return best;
  }
  // 離したときに嵌る位置。離す瞬間の座標は、指やマウスのブレで直前の表示とずれるため、見えていた影を優先する。
  // shown は最後に出した影 {position, hiddenAt}（表示中は hiddenAt が null、一度も出していなければ shown が null）。
  // target は離した座標での判定 {x, y, position}、time は離した時刻。
  function releasePosition(shown,target,time){
    if(shown && shown.hiddenAt===null)return shown.position;
    if(target.position || !shown)return target.position;
    const [col,row]=shown.position;
    const near=Math.max(Math.abs(col-target.x),Math.abs(row-target.y))<=settings.releaseRadius;
    return near && time-shown.hiddenAt<=settings.releaseGrace ? shown.position : null;
  }
  // 配置の答え合わせは見本の座標と比較せず、実際の開口部の向かい側を調べる。
  function connected(level,placed){
    if(placed.size!==Object.keys(level.plans).length)return false;
    const doors=new Set();
    for(const [id,[left,top]] of placed){
      for(const {x,y,side,type} of level.plans[id].edges){
        if(type==='door')doors.add([left+x,top+y,side].join());
      }
    }
    for(const [id,[left,top]] of placed){
      for(const {x,y,side,type} of level.plans[id].edges){
        const [dx,dy]=directions[side], nx=left+x+dx, ny=top+y+dy;
        if(type==='entry' && !level.outside(nx,ny))return false;
        if(type==='door' && !doors.has([nx,ny,opposite[side]].join()))return false;
      }
    }
    return true;
  }
  function solved(level,placed) {
    if(!Object.keys(level.plans).every(id=>placed.has(id)))return false;
    for(const [id,[col,row]] of placed){
      if(!fits(level,placed,id,col,row))return false;
    }
    return connected(level,placed);
  }
  // 筆記の中庭と実技の枠を同じマスから描く。
  function areaPath(area) {
    return Array.from(area, cell => 'M' + cell + 'h1v1h-1z').join('');
  }
  // 実技3でこの倍率以下まで縮小すると、枠の外の黒が見える。
  function revealZoom(level) {
    return settings.revealFill * settings.framedViewCells / Math.max(level.width, level.height);
  }
  return {levels:designs.map(build),fits,snapPosition,releasePosition,connected,solved,settings,areaPath,revealZoom};
})();
