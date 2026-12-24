// 実技の部屋のパーツの絵。floorplans.js の plans（マスの並びと、辺ごとの壁・扉）から、床・家具・壁・扉を重ねた SVG を作る。
// 家具と扉の部品は plan-parts.js、太さと幅は floorplans.js の settings、色は plan-parts.css と practical-puzzle.css。
// 座標は1マスを1とし、パーツの左上を原点にする。
const planPieces = (() => {
  const {settings} = floorplans;
  // 壁に沿わせる家具の [幅, 奥行き]。Madoris の配置物と同じ縦横比にしてある。
  const wallItems = {
    sofa: [1.2, .48], bed: [1.32, .6], desk: [1.25, .55],
    kitchen: [1.3, .37], bath: [1, .4], washroom: [.5, .32]
  };

  const floorPath = plan => plan.cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('');

  // ---- 壁と扉 ----
  // 辺1本の壁と、そこにある扉。辺が x=0..1、部屋の内側が +y になる向きで描き、実際の辺へ回して合わせる。
  function edgeDrawing({x, y, side, type}) {
    const [left, top, angle] = {N: [x, y, 0], E: [x+1, y, 90], S: [x+1, y+1, 180], W: [x, y+1, 270]}[side];
    const place = `transform="translate(${left} ${top}) rotate(${angle})"`;
    return {
      wall: `<path ${place} d="M0 0H1"/>`,
      opening: type === 'wall' ? '' : `<g ${place}>${doorDrawing(side, type)}</g>`
    };
  }
  function doorDrawing(side, type) {
    const wall = settings.wallThickness;
    const centered = (width, door) => `<g transform="translate(${(1-width)/2} 0)">${door}</g>`;
    // 玄関は Madoris の出口と同じ両開き戸で、家の外へ開く。
    if (type === 'entry') return centered(settings.entryWidth, planParts.doubleDoor(settings.entryWidth, wall, -1));
    // 扉は隣の部屋と重なって1枚になるので、弧は東・南の辺を持つ側だけが描く。
    return centered(settings.doorWidth, planParts.door(settings.doorWidth, wall, side === 'E' || side === 'S' ? 1 : 0));
  }

  // ---- 家具 ----
  // 家具は、壁のままの辺に面した隣り合う2マス（以下「帯」）の中に、壁に沿わせて置く。
  // 帯の中の座標は、壁の中心線が y=0 で、壁に沿って x=0..2、部屋の奥へ y が増える。
  // 帯は北・南・西・東の順に探す。置く壁の指定（plan.furnitureWall）があれば、その帯を先頭にする。
  function wallBands(plan) {
    const hasCell = (x, y) => plan.cells.some(([a, b]) => a === x && b === y);
    const isWall = (x, y, side) => plan.edges.some(edge => edge.x === x && edge.y === y && edge.side === side && edge.type === 'wall');
    const bands = [];
    for (const side of ['N', 'S', 'W', 'E']) {
      for (const [x, y] of plan.cells) {
        const [nextX, nextY] = side === 'N' || side === 'S' ? [x+1, y] : [x, y+1];
        if (!hasCell(nextX, nextY) || !isWall(x, y, side) || !isWall(nextX, nextY, side)) continue;
        const transform = {
          N: `translate(${x} ${y})`, S: `translate(${x+2} ${y+1}) rotate(180)`,
          W: `translate(${x} ${y+2}) rotate(-90)`, E: `translate(${x+1} ${y}) rotate(90)`
        }[side];
        const wall = plan.furnitureWall;
        const chosen = wall && wall.x === x && wall.y === y && wall.side === side;
        const band = {cells: [[x, y], [nextX, nextY]], transform: chosen && wall.mirrored ? transform + ' translate(2 0) scale(-1 1)' : transform};
        if (chosen) bands.unshift(band);
        else bands.push(band);
      }
    }
    return bands;
  }
  // 壁に沿わせる家具を、帯の真ん中にそろえて左から並べる。
  function wallRow(items) {
    const gap = .06, back = settings.wallThickness / 2;
    const total = items.reduce((sum, item) => sum + wallItems[item][0], 0) + gap * (items.length - 1);
    let left = (2 - total) / 2;
    return items.map(item => {
      const [width, depth] = wallItems[item];
      let figure = planParts[item](left, back, width, depth);
      // 机には、机に向かう椅子を添える。
      if (item === 'desk') figure += `<g transform="rotate(180 ${left+.42} ${back+.43})">${planParts.chair(left+.31, back+.33, .22, .2)}</g>`;
      left += width + gap;
      return figure;
    }).join('');
  }
  // ダイニングのテーブルと、向かい合う2脚ずつの椅子（Madoris の2つ並び椅子）。
  function diningTable() {
    const chairs = [.6, 1.2].map(x => planParts.chair(x, .08, .2, .18) +
      `<g transform="rotate(180 ${x+.1} .83)">${planParts.chair(x, .74, .2, .18)}</g>`).join('');
    return planParts.table(.45, .28, 1.1, .44) + chairs;
  }
  function furnitureDrawing(plan) {
    const bands = wallBands(plan), used = new Set();
    const isFree = cell => !used.has(cell.join());
    // 他の家具とマスが重ならない帯だけを使う。見つからなければ描かずに知らせる（重ねて描かない）。
    function onWall(name, drawing) {
      const band = bands.find(({cells}) => cells.every(isFree));
      if (!band) {
        console.warn('家具を置ける壁がありません:', plan.name, name);
        return '';
      }
      band.cells.forEach(cell => used.add(cell.join()));
      return `<g transform="${band.transform}">${drawing}</g>`;
    }
    // 床下収納は、家具の無いマスの真ん中へ。
    function onFreeCell(name, size) {
      const cell = plan.cells.find(isFree);
      if (cell) return planParts[name](cell[0]+.5-size/2, cell[1]+.5-size/2, size, size);
      console.warn('家具を置く空きマスがありません:', plan.name, name);
      return '';
    }
    return plan.furniture.map(name => {
      if (name === 'underfloor') return onFreeCell(name, .26);
      if (name === 'table') return onWall(name, diningTable());
      // 配列で書いた家具（浴槽と洗面台）は、1本の帯に並べる。
      return onWall(name, wallRow([].concat(name)));
    }).join('');
  }

  // ---- 画面に置く要素 ----
  // パーツと同じマス数の大きさの要素を作り、中に SVG を描く。1マスの大きさは CSS の --unit。
  function planElement(className, plan, drawing) {
    const element = create('div', {
      className, innerHTML: `<svg viewBox="0 0 ${plan.width} ${plan.height}" aria-hidden="true">${drawing}</svg>`
    });
    element.style.setProperty('--cols', plan.width);
    element.style.setProperty('--rows', plan.height);
    return element;
  }
  // 部屋のパーツ。床（つかむ当たり判定を兼ねる）→家具→壁→扉の順に重ねる。扉は壁の上を紙色で抜く。
  function piece(id, plan) {
    const edges = plan.edges.map(edgeDrawing);
    const element = planElement('plan-piece', plan,
      `<path class="plan-fill" d="${floorPath(plan)}"/>${furnitureDrawing(plan)}<g class="plan-wall" stroke-width="${settings.wallThickness}">${edges.map(edge => edge.wall).join('')}</g>${edges.map(edge => edge.opening).join('')}`);
    element.dataset.plan = id;
    element.setAttribute('role', 'img');
    element.setAttribute('aria-label', plan.name);
    return element;
  }
  // 今離せば嵌る位置に出す影。縁はマスの境目に引かず、パーツの外周（plan.edges は他の部屋に面した辺＝外周）だけに引く。
  function shadow(plan) {
    const outline = plan.edges.map(({x, y, side}) => ({N: `M${x} ${y}h1`, E: `M${x+1} ${y}v1`, S: `M${x} ${y+1}h1`, W: `M${x} ${y}v1`})[side]).join('');
    return planElement('plan-shadow', plan, `<path class="plan-shadow-fill" d="${floorPath(plan)}"/><path class="plan-shadow-line" d="${outline}"/>`);
  }
  // 掴んでいるパーツに、ぶつかっているマスの印を重ねる。塗るマスは markBlocked で決める。
  function addBlockedMark(element) {
    element.querySelector('svg').insertAdjacentHTML('beforeend', '<path class="plan-blocked"/>');
  }
  function markBlocked(element, cells) {
    element.querySelector('.plan-blocked').setAttribute('d', floorPath({cells}));
  }
  return {piece, shadow, addBlockedMark, markBlocked};
})();
