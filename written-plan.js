// 筆記の問５（魔法文字の順番の問題）に出す、中庭を囲む平屋の間取り図。『マドリカ不動産の出口』の印刷シートに合わせ、
// 白い紙に黒い壁と細線だけで描く。扉・窓・水回りなどの部品は plan-parts.js（Madoris から移植）。
// 家は実技3の白い枠と同じ 11×11 マスで、中庭（.）も同じ形。紙の大きさは writtenPlanStyle の paper で、家がなるべく大きく見えるよう余白を詰めてある。

// 見た目の調整値。紙の幅と高さ・1マスの大きさ・家の左上の位置・壁厚・扉や窓の開口幅（単位は紙の座標）。
const writtenPlanStyle = { paper: [840, 784], cell: 64, left: 24, top: 24, wall: 9, door: 36, entrance: 60, window: 50 };

// 1文字＝1マス。同じ文字は同じ部屋で、違う文字との境に壁を引く。
// L: LDK、W: クローゼット（ウォークイン）、M: 主寝室、H: 廊下、T: トイレ、S: 洗面所、B: 浴室、C: 洋室のクローゼット、R: 洋室、E: 玄関、.: 中庭
// 中庭（.）は実技3の枠と同じ並びにすること（テストで確かめている）。
const writtenMap = [
  'LLLLWWWWMMM',
  'LLLLHHHHMMM',
  'LLLL...HMMM',
  'LLLL...HHHH',
  'LLL.....TSS',
  'LL.......SS',
  'LL.......BB',
  'LL.......BB',
  'LL.......CC',
  'LLLLEEERRRR',
  'LLLLEEERRRR'
];

// マス単位の座標を紙の座標へ。
const planX = cells => writtenPlanStyle.left + cells * writtenPlanStyle.cell;
const planY = cells => writtenPlanStyle.top + cells * writtenPlanStyle.cell;

// 部屋の表記。魔法文字は書かず、部屋名と広さ（1マス＝半畳）だけにする。
// 文字は家具・扉の弧・壁から少し離して置く。部屋名、下の小さな表記、中心X、部屋名のY（どちらもマス単位）
const planRooms = [
  ['キッチン', null, 2, 1.25],
  ['ダイニング', null, 2, 2.55],
  ['LDK', '(約17帖)', 1, 5.4],
  ['リビング', null, 2, 9.65],
  ['クローゼット', null, 6, .78],
  ['廊下', null, 5.5, 1.62],
  ['主寝室', '(約4.5帖)', 9.5, .5],
  ['トイレ', null, 8.5, 4.42],
  ['洗面所', null, 9.6, 4.6],
  ['浴室', null, 10, 6.55],
  ['洋室', '(約4帖)', 8.2, 9.75],
  // 玄関は部屋（4〜7, 9〜11 マス）の真ん中。文字のベースラインなので中心より少し下にする。
  ['玄関', null, 5.5, 10.1],
  // 駐車場は描かず、勝手口の外に行き先だけ書く（問５の道順の行き先。選択肢にはない）。
  ['駐車場', null, 12.05, 3.19]
];

// 地図から壁の中心線を作る。隣のマスと文字が違う辺（家の外周を含む）に壁を引く。
function writtenWalls() {
  const segments = [];
  writtenMap.forEach((row, y) => Array.from(row).forEach((room, x) => {
    if (x === 0) segments.push(`M${planX(0)} ${planY(y)}V${planY(y+1)}`);
    if (y === 0) segments.push(`M${planX(x)} ${planY(0)}H${planX(x+1)}`);
    if (row[x+1] !== room) segments.push(`M${planX(x+1)} ${planY(y)}V${planY(y+1)}`);
    if (writtenMap[y+1]?.[x] !== room) segments.push(`M${planX(x)} ${planY(y+1)}H${planX(x+1)}`);
  }));
  return segments.join('');
}

// 部品を、壁の中心線上の (x, y) マスから角度 angle で置く。0° は右へ伸びる横の壁、90° は下へ伸びる縦の壁。
function onWall(x, y, angle, body) {
  return `<g transform="translate(${planX(x)} ${planY(y)}) rotate(${angle})">${body}</g>`;
}

function writtenOpenings() {
  const {wall, door, entrance, window: windowWidth} = writtenPlanStyle;
  const {door: hinged, doubleDoor, window: sash, closetDoor} = planParts;
  // 横の壁では side -1 が上、1 が下。縦の壁（90°）では -1 が右、1 が左へ開く。
  return [
    onWall(4, 1.22, 90, hinged(door, wall, -1)),     // LDK → 廊下
    onWall(4, .22, 90, hinged(door, wall, 1)),       // クローゼット → キッチン（問５の道順で通る。ハンガーに当たらないようキッチン側へ開く）
    onWall(8, .22, 90, hinged(door, wall, -1)),      // クローゼット → 主寝室
    onWall(9.22, 3, 0, hinged(door, wall, -1)),      // 廊下 → 主寝室
    onWall(8.22, 4, 0, hinged(door, wall, -1)),      // トイレ（廊下へ開く）
    onWall(10.22, 4, 0, hinged(door, wall, 1)),      // 廊下 → 洗面所
    onWall(9.22, 6, 0, hinged(door, wall, -1)),      // 浴室 → 洗面所
    onWall(11, 3.22, 90, hinged(door, wall, -1)),    // 廊下 → 屋外（駐車場へ）
    onWall(4, 9.22, 90, hinged(door, wall, 1)),      // 玄関 → LDK
    onWall(7, 9.22, 90, hinged(door, wall, -1)),     // 玄関 → 洋室
    onWall(5.5 - entrance / 2 / writtenPlanStyle.cell, 11, 0, doubleDoor(entrance, wall, 1)), // 玄関の出入口
    // 外の窓
    onWall(1.2, 0, 0, sash(windowWidth * 1.2, wall)), onWall(8.6, 0, 0, sash(windowWidth * 1.4, wall)),
    onWall(0, 2.3, 90, sash(windowWidth * 1.2, wall)), onWall(0, 5.2, 90, sash(windowWidth * 1.2, wall)),
    onWall(1, 11, 0, sash(windowWidth * 1.6, wall)), onWall(8, 11, 0, sash(windowWidth * 1.6, wall)),
    onWall(11, 4.7, 90, sash(windowWidth * .8, wall)), onWall(11, 6.4, 90, sash(windowWidth * 1.2, wall)),
    // 中庭に面した窓
    onWall(4, 2.25, 90, sash(windowWidth * 1.2, wall)), onWall(2, 5.8, 90, sash(windowWidth * 1.8, wall)),
    onWall(4.6, 2, 0, sash(windowWidth * 2.4, wall)), onWall(7, 2.2, 90, sash(windowWidth * 1.2, wall)),
    onWall(8, 4.25, 90, sash(windowWidth * .6, wall)),
    onWall(4.8, 9, 0, sash(windowWidth * 1.6, wall)), onWall(7.3, 9, 0, sash(windowWidth * 1.6, wall)),
    // 洋室のクローゼットの折れ戸
    onWall(9.15, 9, 0, `<rect class="part-paper" y="${-wall*.6}" width="109" height="${wall*1.2}"/>${closetDoor(0, wall/2, 109, 18)}`)
  ].join('');
}

function writtenFixtures() {
  const p = planParts;
  const inset = writtenPlanStyle.wall / 2;
  const turn = (cx, cy, body) => `<g transform="rotate(180 ${cx} ${cy})">${body}</g>`;
  // ダイニングのテーブルと、その上下に2脚ずつの椅子
  const tableX = planX(2) - 50, tableY = planY(3.2);
  const chair = (x, y, turned) => turned ? turn(x + 11, y + 10, p.chair(x, y, 22, 20)) : p.chair(x, y, 22, 20);
  // 洗面台は東の壁に沿わせる（回転で箱の上辺が壁に付く）
  const washroom = `<g transform="translate(${planX(11) - inset} ${planY(5.05)}) rotate(90)">${p.washroom(0, 0, 56, 36)}</g>`;
  return [
    p.kitchen(planX(0) + inset + 12, planY(0) + inset, 150, 42),
    p.table(tableX, tableY, 100, 40),
    chair(tableX + 17, tableY - 23), chair(tableX + 61, tableY - 23),
    chair(tableX + 17, tableY + 43, true), chair(tableX + 61, tableY + 43, true),
    // リビングのソファは西の壁に沿わせる
    `<g transform="translate(${planX(0) + inset} ${planY(8.85)}) rotate(-90)">${p.sofa(0, 0, 100, 40)}</g>`,
    // クローゼットの北の壁のハンガーと、洋室のクローゼット（C）のハンガー
    p.hanger(planX(4) + 12, planY(0) + inset + 3, 232, 18),
    p.hanger(planX(9) + 12, planY(8) + inset + 3, 104, 18),
    // ベッドは枕を東の壁へ向ける
    turn(planX(11) - inset - 53, planY(1.55), p.bed(planX(11) - inset - 106, planY(1.55) - 24, 106, 48)),
    turn(planX(11) - inset - 53, planY(10.3), p.bed(planX(11) - inset - 106, planY(10.3) - 24, 106, 48)),
    // 水回り
    turn(planX(8.5), planY(5) - inset - 15, p.toilet(planX(8.5) - 13, planY(5) - inset - 30, 26, 30)),
    washroom,
    turn(planX(10), planY(8) - inset - 18.5, p.bath(planX(10) - 46, planY(8) - inset - 37, 92, 37))
  ].join('');
}

// 屋外（勝手口から駐車場への矢印）と敷地の境界は細線。アプローチと玄関の上がり框は描かない。
function writtenGrounds() {
  const [width, height] = writtenPlanStyle.paper;
  return `<g class="plan-site">
    <rect x="8" y="8" width="${width - 16}" height="${height - 16}"/>
    <path d="M${planX(11.65)} ${planY(3.5)}H${planX(12.5)}m-8 -6 8 6-8 6"/>
  </g>`;
}

// 中庭の地面を斜線で示す（色は使わない）。形は実技3の枠の中庭そのもので、壁は writtenWalls が引く。
function writtenCourtyard() {
  const {courtyard, width, height} = floorplans.levels.at(-1);
  const {cell} = writtenPlanStyle;
  const place = `translate(${planX(0)} ${planY(0)}) scale(${cell})`;
  return `<defs>
    <pattern id="garden-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0V9" class="plan-hatch"/>
    </pattern>
    <clipPath id="garden"><path transform="${place}" d="${floorplans.areaPath(courtyard)}"/></clipPath>
  </defs>
  <rect x="${planX(0)}" y="${planY(0)}" width="${width*cell}" height="${height*cell}" fill="url(#garden-hatch)" clip-path="url(#garden)"/>`;
}

// 部屋名と小さな表記を縦に並べる。中庭の斜線の上では白地を敷いて読みやすくする。
function roomLabel(name, sub, x, y, backed) {
  const lines = [[name, 'plan-room'], [sub, 'plan-sub']].filter(([text]) => text);
  const backing = backed ? `<rect class="part-paper" x="${x-52}" y="${y-18}" width="104" height="${lines.length*22+4}"/>` : '';
  return backing + lines.map(([text, type], i) => `<text class="${type}" x="${x}" y="${y + i*22}">${text}</text>`).join('');
}

function writtenPlan() {
  const labels = [
    ...planRooms.map(([name, sub, x, y]) => roomLabel(name, sub, planX(x), planY(y))),
    roomLabel('中庭', '(Courtyard)', planX(5.5), planY(6.3), true)
  ].join('');
  const [width, height] = writtenPlanStyle.paper;
  return `<div class="written-plan" style="aspect-ratio:${width}/${height}" aria-label="問５の間取り図">
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="中庭を囲む平屋の間取り図。${planRooms.map(([name]) => name).join('、')}、中庭">
      <rect class="part-paper" width="${width}" height="${height}"/>
      ${writtenGrounds()}
      ${writtenCourtyard()}
      ${writtenFixtures()}
      <path class="plan-wall" stroke-width="${writtenPlanStyle.wall}" d="${writtenWalls()}"/>
      ${writtenOpenings()}
      ${labels}
    </svg>
  </div>`;
}
