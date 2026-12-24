// 実技試験の間取り（3問）と、パーツを置ける位置・合否の判定。画面には触らない。
// パーツの絵は plan-pieces.js、掴んで運ぶ操作は practical-puzzle.js。中庭の形は筆記の間取り図（written-plan.js）でも使う。
const floorplans = (() => {
  const settings = {
    // ズームの速さ。wheelStep はホイール1回ぶんの倍率、pinchRate は指の開き具合に対する効き（1で指と同じだけ、小さいほど遅い）。
    minZoom: .55, maxZoom: 2.2, wheelStep: 1.02, pinchRate: .3,
    // スマホのトレイで、指を scrollDecision px 動かした時点の向きで、パーツを運ぶかトレイをスクロールするかを決める。
    // スクロールの向き（縦持ちなら真横）からの傾きが scrollAngle 度以内ならスクロール、それ以外はパーツを運ぶ。
    // scrollAngle を大きくするほどスクロールしやすく、小さくするほどパーツを掴みやすい。
    scrollDecision: 5, scrollAngle: 25,
    // はめ込みの許容範囲（マス）。落とした位置から縦横それぞれこの距離までのマス目で、置ける一番近い位置へ吸着する。
    // .5 で四捨五入した1か所だけ。大きくするほど合わせやすいが、運ぶ途中で離したときも近くに嵌りやすくなる。
    snapRadius: .75,
    // 離す瞬間の手ブレの救済。嵌る影（オレンジ）が消えてから releaseGrace ミリ秒以内で、
    // 影の位置から縦横それぞれ releaseRadius マス以内なら、消える直前の影の位置に嵌める。
    releaseGrace: 200, releaseRadius: 1.25,
    // 実技3の盤面。等倍で一辺に映すマス数（枠の一辺より少ないので、白が画面の外まで続いて見える）と、
    // 枠の一辺が盤面のこの割合以下まで縮んだら外の黒が見えた（外枠を見つけた）ことにする割合。
    framedViewCells: 9, revealFill: .96,
    // 盤面の枠のまわりに空けるマス数と、1マスの大きさの上限（px）。
    boardMargin: 1.4, maxCell: 70,
    // スマホでは枠を横いっぱいに広げるので、余白を狭く、上限を大きくする。余白は、枠の外へ開く玄関の扉が切れない幅を残す。
    mobileBoardMargin: .8, mobileMaxCell: 110,
    // トレイの1マスの大きさの上限と、パーツのまわりに空ける幅・スマホで部屋名と枠の余白に空ける高さ（px）。
    trayMaxCell: 42, trayTileInset: 16, mobileLabelSpace: 36,
    // トレイの部屋名を、パーツからはみ出た図（外へ開く玄関の扉など）から横にずらすときに空ける間隔（px）。
    trayLabelGap: 4,
    // パーツの見た目（1マス＝1）。壁厚・扉の開口幅・玄関の両開き戸の開口幅。
    // 印刷シートの比率は壁厚 .056・扉 .17（タイル45mmに対し2.5mm・7.5mm）。ここは画面で
    // 扉の繋がりを読み取れるよう、壁を太く、扉を広くしてある。
    wallThickness: .09, doorWidth: .36, entryWidth: .6,
    // トレイに並べる順番。
    order: ['D', 'C', 'G', 'B', 'H', 'A', 'F', 'E']
  };

  // 部屋名と、置く家具（plan-parts.js の部品名）。印刷シートに合わせて色は付けず、家具で見分ける。
  // 玄関は家具の代わりに、出入口の両開き戸が目印になる。[[a, b]] と書いた家具は、同じ壁に並べて置く。
  const rooms = {
    A: ['居間', ['sofa']], B: ['ダイニング', ['table']],
    C: ['寝室', ['bed']], D: ['書斎', ['desk']],
    E: ['台所', ['kitchen', 'underfloor']], F: ['子ども部屋', ['bed']],
    G: ['玄関', []], H: ['浴室', [['bath', 'washroom']]]
  };
  // 3問の間取り。map は1文字＝1マスで、同じ文字のマスが1枚のパーツ。空白は家の外、. は中庭。
  // doors（部屋どうしの扉）と entrance（玄関の出入口）は [列, 行, 方角] で、そのマスからその方角へ開口する。
  // furnitureWalls は、部屋の最初の家具を沿わせる壁。書いていない部屋は、空いている壁へ自動で置く。
  // [列, 行, 方角] のマスから右（東西の壁なら下）へ2マスぶんの壁に置く。最後に 'mirror' を足すと左右を裏返す（ベッドの枕の向きなど）。
  const designs = [
    {
      map: [
        'AACC',
        'AACC',
        'GGEE',
        'GGEE'
      ],
      doors: [[1,0,'E'], [0,1,'S'], [3,1,'S']],
      entrance: [0,3,'S']
    },
    {
      // 8枚とも違う形で、扉を見なくても、枠に全部収まる並べ方は1通りしかない（game.test.js で数えて確かめる）。
      map: [
        'AABBBCCC ',
        'AAABECCD ',
        ' AHEEECDD',
        ' GHHHEFFD',
        ' GG    FF',
        ' GG    FF'
      ],
      doors: [[1,0,'E'], [4,0,'E'], [3,1,'S'], [6,2,'E'], [5,3,'E'], [1,2,'S'], [1,3,'E']],
      furnitureWalls: {A: [0,0,'W'], C: [6,0,'N','mirror'], F: [7,5,'S']},
      entrance: [1,5,'S']
    },
    {
      // 黒い39マスの中庭に対し、周囲の白い82マスを全パーツで埋める。
      map: [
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
      doors: [[3,0,'E'], [6,0,'E'], [0,2,'S'], [10,2,'S'], [0,5,'S'], [10,5,'S'], [3,10,'E'], [6,10,'E']],
      entrance: [0,4,'W']
    }
  ];

  // ---- 間取りを組み立てる ----
  const directions = {N: [0,-1], E: [1,0], S: [0,1], W: [-1,0]};
  const opposite = {N: 'S', E: 'W', S: 'N', W: 'E'};
  // マスを Set に入れるときの書き方。
  const cellKey = (x, y) => x + ',' + y;

  // 1問ぶんのデータ。plans はパーツごとの大きさ・マス・辺（座標はパーツの左上から）、
  // occupied は部屋のマス、courtyard は中庭のマス、outside は家の外かどうか。
  function build({map, doors, entrance, furnitureWalls = {}}) {
    const markAt = (x, y) => map[y]?.[x]?.trim();
    const cellsOf = mark => map.flatMap((line, y) => Array.from(line, (_, x) => [x, y]).filter(([x]) => line[x] === mark));
    const hasDoor = (x, y, side) => doors.some(door => door.join() === [x, y, side].join());
    // 扉は片側の部屋にだけ書いてあるので、隣のマスからの扉も見る。
    function edgeType(x, y, side) {
      const [dx, dy] = directions[side];
      if (entrance.join() === [x, y, side].join()) return 'entry';
      return hasDoor(x, y, side) || hasDoor(x+dx, y+dy, opposite[side]) ? 'door' : 'wall';
    }

    const plans = {}, occupied = new Set();
    for (const [id, [name, furniture]] of Object.entries(rooms)) {
      const cells = cellsOf(id);
      if (!cells.length) continue;
      const xs = cells.map(([x]) => x), ys = cells.map(([, y]) => y);
      const left = Math.min(...xs), top = Math.min(...ys);
      const edges = [];
      for (const [x, y] of cells) {
        occupied.add(cellKey(x, y));
        for (const [side, [dx, dy]] of Object.entries(directions)) {
          if (markAt(x+dx, y+dy) !== id) edges.push({x: x-left, y: y-top, side, type: edgeType(x, y, side)});
        }
      }
      const [wallX, wallY, side, mirror] = furnitureWalls[id] ?? [];
      plans[id] = {
        name, furniture, furnitureWall: side && {x: wallX-left, y: wallY-top, side, mirrored: mirror === 'mirror'}, width: Math.max(...xs) - left + 1, height: Math.max(...ys) - top + 1,
        cells: cells.map(([x, y]) => [x-left, y-top]), edges
      };
    }
    const courtyard = new Set(cellsOf('.').map(([x, y]) => cellKey(x, y)));
    return {
      plans, occupied, courtyard, allCells: new Set([...occupied, ...courtyard]),
      outside: (x, y) => !markAt(x, y), width: map[0].length, height: map.length
    };
  }

  // ---- パーツを置ける位置 ----
  // placed は置いたパーツ（id → 左上のマス [列, 行]）、area は置いてよいマスの集合。
  // パーツ id を (col, row) に置くとき、ぶつかるマス（置いてよいマスの外か、ほかのパーツの上）を、パーツの左上からの座標で返す。
  function blockedCells(level, placed, id, col, row, area = level.occupied) {
    const taken = new Set();
    for (const [other, [left, top]] of placed) {
      if (other !== id) for (const [x, y] of level.plans[other].cells) taken.add(cellKey(left+x, top+y));
    }
    return level.plans[id].cells.filter(([x, y]) => {
      const cell = cellKey(col+x, row+y);
      return !area.has(cell) || taken.has(cell);
    });
  }
  // パーツ id を (col, row) に置けるか。ぶつかるマスが1つもなければよい。
  function fits(level, placed, id, col, row, area = level.occupied) {
    return !blockedCells(level, placed, id, col, row, area).length;
  }
  // (x, y) はパーツ左上のマス座標（小数）。縦横とも radius 以内で置けるマス目のうち一番近いものを返し、無ければ null。
  function snapPosition(level, placed, id, x, y, area = level.occupied, radius = settings.snapRadius) {
    let best = null, bestDistance = Infinity;
    for (let row = Math.ceil(y-radius); row <= Math.floor(y+radius); row++) {
      for (let col = Math.ceil(x-radius); col <= Math.floor(x+radius); col++) {
        const distance = Math.hypot(col-x, row-y);
        if (distance < bestDistance && fits(level, placed, id, col, row, area)) {
          best = [col+0, row+0]; // Math.ceil(-.5) などが返す -0 を 0 にそろえる。
          bestDistance = distance;
        }
      }
    }
    return best;
  }
  // 離したときに嵌る位置。離す瞬間の座標は、指やマウスのブレで直前の表示とずれるため、見えていた影を優先する。
  // shown は最後に出した影 {position, hiddenAt}（表示中は hiddenAt が null、一度も出していなければ shown が null）。
  // target は離した座標での判定 {x, y, position}、time は離した時刻。
  function releasePosition(shown, target, time) {
    if (shown && shown.hiddenAt === null) return shown.position;
    if (target.position || !shown) return target.position;
    const [col, row] = shown.position;
    const near = Math.max(Math.abs(col - target.x), Math.abs(row - target.y)) <= settings.releaseRadius;
    return near && time - shown.hiddenAt <= settings.releaseGrace ? shown.position : null;
  }

  // ---- 合否 ----
  // 見本の配置とは比べない。全部のパーツが置いてあり、実際の開口部がつながっていればよい。
  // 玄関の出入口は家の外に、扉は隣の部屋の扉に面していること。
  function connected(level, placed) {
    if (placed.size !== Object.keys(level.plans).length) return false;
    const openings = [...placed].flatMap(([id, [left, top]]) =>
      level.plans[id].edges.filter(({type}) => type !== 'wall').map(({x, y, side, type}) => ({x: left+x, y: top+y, side, type})));
    const doors = new Set(openings.filter(({type}) => type === 'door').map(({x, y, side}) => [x, y, side].join()));
    return openings.every(({x, y, side, type}) => {
      const [dx, dy] = directions[side];
      return type === 'entry' ? level.outside(x+dx, y+dy) : doors.has([x+dx, y+dy, opposite[side]].join());
    });
  }
  function solved(level, placed) {
    return [...placed].every(([id, [col, row]]) => fits(level, placed, id, col, row)) && connected(level, placed);
  }

  // ---- 盤面の絵と倍率 ----
  // マスの集合を塗る SVG のパス。実技の盤面と、筆記の間取り図の中庭に使う。
  function areaPath(area) {
    return Array.from(area, cell => 'M' + cell + 'h1v1h-1z').join('');
  }
  // 実技3でこの倍率以下まで縮小すると、枠の外の黒が見える。
  function revealZoom(level) {
    return settings.revealFill * settings.framedViewCells / Math.max(level.width, level.height);
  }
  return {levels: designs.map(build), fits, blockedCells, snapPosition, releasePosition, connected, solved, settings, areaPath, revealZoom};
})();
