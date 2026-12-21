// ドット絵のアイコン。HTML には icon('名前') を書いておき、画面に出したあとに drawIcons で絵を描き込む。
const icon = name => `<i aria-hidden="true" data-icon="${name}"></i>`;
function drawIcons(root) {
  root.querySelectorAll('[data-icon]').forEach(drawIcon);
}
// 低解像度のキャンバスに描き、整数ピクセルの輪郭を残して拡大する。
function painter(canvas) {
  const ctx = canvas.getContext('2d');
  const ink = '#383342';
  function rect(x,y,w,h,color) { ctx.fillStyle=color;ctx.fillRect(x,y,w,h); }
  function poly(points,color) {
    // 各走査線を整数座標で塗る。
    const ys=points.map(p=>p[1]);
    for(let y=Math.min(...ys);y<Math.max(...ys);y++) {
      const xs=[];
      points.forEach(([x1,y1],i)=>{
        const [x2,y2]=points[(i+1)%points.length];
        if((y1<=y+.5 && y2>y+.5)||(y2<=y+.5 && y1>y+.5)) xs.push(x1+(y+.5-y1)*(x2-x1)/(y2-y1));
      });
      xs.sort((a,b)=>a-b);
      for(let i=0;i+1<xs.length;i+=2) rect(Math.round(xs[i]),y,Math.round(xs[i+1])-Math.round(xs[i]),1,color);
    }
  }
  function box(x,y,w,h,c){rect(x,y,w,h,ink);rect(x+1,y+1,w-2,h-2,c);}
  return {rect,poly,box,ink};
}
function drawIcon(el) {
  const type=el.dataset.icon,c=document.createElement('canvas');
  c.width=24;c.height=24;el.replaceChildren(c);
  const {rect:r,box:b,poly:p,ink:k}=painter(c), cream='#fff4d7',blue='#a6cbe0',pink='#f3a08b';
  if(type==='exam'||type==='paper'){
    p([[5,1],[16,1],[21,6],[21,23],[4,23],[4,1]],k);p([[6,3],[15,3],[19,7],[19,21],[6,21]],cream);r(15,3,1,5,k);r(15,7,5,1,k);r(8,10,9,2,blue);r(8,14,8,1,k);r(8,17,6,1,k);
  }else if(type==='plan'){
    // 実技試験のタブ。部屋が4つの間取り図。
    r(2,3,20,18,k);r(4,5,7,6,cream);r(13,5,7,6,'#d9e5df');r(4,13,7,6,'#f4dfc8');r(13,13,7,6,cream);
    r(11,7,2,2,cream);r(7,11,2,2,cream);r(16,11,2,2,cream);r(11,15,2,2,cream);
  }else if(type==='ghost'){
    const body=[[2,21],[3,17],[3,8],[5,4],[9,2],[15,2],[19,5],[20,10],[20,15],[23,18],[18,21],[15,20],[12,23],[8,20],[5,22]];
    p(body,k);p(body.map(([x,y])=>[Math.round(12+(x-12)*.84),Math.round(12+(y-12)*.84)]),'#b3b5ea');
    p([[5,18],[5,7],[9,4],[14,4],[17,7],[17,13],[13,18],[9,16]],'#f4f6ff');
    r(7,9,2,4,k);r(12,9,2,4,k);r(9,14,3,1,k);
  }else if(type==='chat'){
    p([[2,3],[18,3],[18,5],[21,5],[21,15],[18,15],[18,18],[10,18],[5,22],[5,17],[2,17]],k);p([[4,5],[17,5],[17,7],[19,7],[19,14],[16,14],[16,16],[9,16],[7,18],[7,15],[4,15]],'#a4cf95');for(let x of [6,10,14])r(x,9,2,2,k);
  }else if(type==='search'){
    p([[6,1],[14,1],[14,3],[18,5],[18,14],[15,16],[23,21],[20,24],[12,17],[6,17],[2,13],[2,5]],k);p([[7,3],[13,3],[16,6],[16,12],[13,15],[7,15],[4,12],[4,6]],blue);r(6,6,2,5,'white');r(8,5,4,2,'white');p([[15,16],[16,15],[21,20],[20,21]],pink);
  }else if(type==='mail'){
    b(1,5,22,15,'#efbf78');p([[3,7],[21,7],[12,15]],k);p([[4,7],[20,7],[12,13]],cream);p([[3,18],[8,12],[9,13],[5,18]],'#aa765f');
  }else if(type==='house'){
    p([[1,11],[11,1],[14,1],[24,11],[21,13],[21,23],[3,23],[3,13]],k);p([[5,12],[12,5],[19,12],[19,21],[5,21]],cream);p([[1,11],[12,1],[23,11],[21,12],[12,5],[3,13]],pink);b(9,13,6,10,'#a6b9c2');
  }else if(type==='browser'){b(1,3,22,17,cream);r(2,4,20,3,blue);r(4,5,2,1,k);r(7,5,2,1,k);}
  else if(type==='lock'){b(7,3,10,12,cream);b(4,10,16,12,'#8f9c9a');r(11,14,2,4,k);}
  // カギアケールで開いた錠前。つるが持ち上がり、右側が抜けている。
  else if(type==='lock-open'){b(7,0,10,8,cream);b(7,6,3,5,cream);b(4,10,16,12,'#ffc85a');r(11,14,2,4,k);}
  else if(type==='clock'){b(3,3,18,18,'#e0d7ed');r(11,6,2,7,k);r(12,12,5,2,k);}
  // 習得した魔法を表すドット絵。順に鍵、外へ広がる矢印、ハート。
  else if(type==='unlock'){
    const gold='#ffc85a';
    b(9,2,12,12,gold);b(12,5,6,6,k);
    p([[10,10],[14,14],[6,22],[2,22],[2,18]],k);
    p([[11,11],[13,13],[5,21],[3,21],[3,19]],gold);
    r(7,18,3,3,gold);r(10,15,3,3,gold);r(10,3,10,1,cream);
  }else if(type==='expand'){
    for(const x of [2,15])for(const y of [2,15]){
      const dx=x===2?1:-1,dy=y===2?1:-1;
      r(x,dy===1?y:y+5,7,2,cream);r(dx===1?x:x+5,y,2,7,cream);
      for(let n=2;n<=7;n++)r((dx===1?2:20)+n*dx,(dy===1?2:20)+n*dy,2,2,blue);
    }
  }else if(type==='rescue'){
    p([[2,7],[6,3],[9,3],[12,6],[15,3],[18,3],[22,7],[22,12],[12,22],[2,12]],k);
    p([[3,7],[6,4],[9,4],[12,7],[15,4],[18,4],[21,7],[21,12],[12,21],[3,12]],pink);
    r(6,7,3,2,cream);r(11,9,2,8,cream);r(8,12,8,2,cream);
  }
  // ヒント。タイトルバーの「？」の吹き出しと、ヒントを話す案内役（顔のある家）。
  else if(type==='hint'){
    b(2,2,20,17,'#a9d3ea');p([[6,18],[12,18],[5,23]],k);p([[7,18],[11,18],[7,20]],'#a9d3ea');
    r(9,5,6,2,k);r(7,7,2,2,k);r(15,7,2,3,k);r(13,10,3,2,k);r(11,11,3,2,k);r(11,15,2,2,k);
  }else if(type==='helper'){
    p([[1,11],[11,1],[14,1],[24,11],[21,13],[21,23],[3,23],[3,13]],k);p([[5,12],[12,5],[19,12],[19,21],[5,21]],cream);
    p([[1,11],[12,1],[23,11],[21,12],[12,5],[3,13]],pink);
    r(8,14,2,3,k);r(15,14,2,3,k);r(6,18,2,1,pink);r(17,18,2,1,pink);r(11,18,3,1,k);r(10,17,1,1,k);r(14,17,1,1,k);
  }
  else if(type==='hat'){
    p([[12,1],[15,3],[19,17],[5,17]],k);p([[12,3],[14,4],[17,16],[7,16]],'#8c76b0');r(7,13,11,2,'#f2c36b');r(11,8,2,2,'#f2c36b');
    p([[1,17],[23,17],[22,21],[2,21]],k);r(3,18,18,2,'#8c76b0');
  }
}
