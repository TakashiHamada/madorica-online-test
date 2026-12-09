// 同じ文字のマスが1枚のパーツ。扉の座標は、そのマスから開口する方角を表す。
const floorplans = (() => {
  const rooms = {
    A: ['居間', '#edcdbb', 'sofa'], B: ['食堂', '#e9dbb9', 'table'],
    C: ['寝室', '#cbdce7', 'bed'], D: ['書斎', '#d8cee2', 'desk'],
    E: ['台所', '#cbded3', 'sink'], F: ['子ども室', '#ebcfda', 'bed'],
    G: ['玄関', '#ded5bf', 'entry'], H: ['浴室', '#c5dddf', 'bath']
  };
  const directions = { N:[0,-1], E:[1,0], S:[0,1], W:[-1,0] };
  const opposite = { N:'S', E:'W', S:'N', W:'E' };
  const settings = {
    maxExpansion:1/15, swipeDistance:120, mobileFrameGrowth:.18, snapRadius:.5,
    maxCell:42, desktopTrayMaxCell:48, boardMargin:1.4, panelGap:8, trayWidthRatio:.8, trayTileInset:12, mobileLabelSpace:30
  };
  const designs = [
    {
      map:['AAABBBCC ', 'AABBBCCC ', ' DDDEEEFF', ' DDEEEFFF', ' GG    HH', ' GG    HH'],
      doors:[[2,0,'E'],[5,0,'E'],[1,1,'S'],[3,2,'E'],[5,3,'E'],[1,3,'S'],[8,3,'S']],
      entrance:[1,5,'S']
    },
    {
      // 黒い39マスの中庭に対し、周囲の白い42マスを全パーツで埋める。
      map:['AAABBBCCC','AAA...CCC','AAA...CCC','GG.....HH','G.......H','G.......H','D.......F','D.......F','DDDEEEFFF'],
      doors:[[2,0,'E'],[5,0,'E'],[0,2,'S'],[8,2,'S'],[0,5,'S'],[8,5,'S'],[2,8,'E'],[5,8,'E']],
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
    for(const [id,[name,tint,furniture]] of Object.entries(rooms)){
      const coords=[];
      map.forEach((line,y)=>Array.from(line).forEach((cell,x)=>{
        if(cell===id){coords.push([x,y]);occupied.add(key(x,y));}
      }));
      const xs=coords.map(([x])=>x), ys=coords.map(([,y])=>y);
      const left=Math.min(...xs), top=Math.min(...ys);
      plans[id]={name,tint,furniture,width:Math.max(...xs)-left+1,height:Math.max(...ys)-top+1,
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
  return {levels:designs.map(build),fits,connected,settings};
})();
