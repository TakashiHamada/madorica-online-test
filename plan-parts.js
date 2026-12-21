// 『マドリカ不動産の出口』の印刷シートと同じ見た目で間取り図を描くための部品。
// 元は Madoris（madorica-moa/Madoris/partsviewer）の配置物で、figures/*.js のパス座標と
// css/*.css の比率をそのまま写している。Madoris は実行時に読まず、ここだけで完結させる。
// 印刷シートに無い家具（ベッド・ソファ・机・テーブル）は、この Web 側に元からあった線画を
// 白黒にして使う。線の太さと色は plan-parts.css の変数で変える。
const planParts = (() => {
  // 家具は「上辺が壁に接する箱」(x, y, 幅, 奥行き) に viewBox ごと縮めて入れる。
  // 線は vector-effect で太さを保つので、箱を何倍にしても細線のまま。
  function part(name, viewBox, body, aspect = 'none') {
    return (x, y, width, height) => `<svg class="part part-${name}" x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${viewBox}" preserveAspectRatio="${aspect}" overflow="visible">${body}</svg>`;
  }

  // Madoris figures/closet.js のハンガー（viewBox 0..100 × 0..25）。
  const hangers = [[12,3.5,20.5,1.6],[24,3,21.5,-2.2],[36,4,20,.9],[49,2.8,21,2.4],[62,3.6,21.8,-1.4],[75,3.2,20.4,2],[88,4.2,21.2,-.9]]
    .map(([x, top, bottom, tilt]) => `<line x1="${x-tilt}" y1="${top}" x2="${x+tilt}" y2="${bottom}"/>`).join('');

  const furniture = {
    // --- Madoris の配置物 ---
    bath: part('bath', '0 0 100 40',
      '<rect x="1.5" y="3" width="97" height="36" rx="21.6" ry="18"/>' +
      '<rect x="9" y="9.25" width="82" height="23.5" rx="14.1" ry="11.75"/>' +
      '<circle cx="20" cy="30" r="3.4"/><path class="paper" d="M76 0 68 18H84Z"/>', 'xMidYMin meet'),
    washroom: part('washroom', '0 0 100 64',
      '<path d="M8 0V56Q8 60 12 60H88Q92 60 92 56V0"/>' +
      '<path d="M25 20H75Q82 20 82 28V42Q82 50 75 50H25Q18 50 18 42V28Q18 20 25 20Z"/>' +
      '<rect class="paper" x="45" y="8" width="10" height="20" rx="2"/>'),
    kitchen: part('kitchen', '0 0 207 58.5',
      '<rect class="paper" x="1.5" y="1.5" width="204" height="55.5"/>' +
      '<rect x="16" y="11" width="67" height="35" rx="8"/>' +
      '<circle cx="145" cy="18" r="9"/><circle cx="126" cy="40" r="9"/><circle cx="164" cy="40" r="9"/>'),
    toilet: part('toilet', '0 0 100 100',
      '<ellipse class="paper" cx="50" cy="55" rx="40" ry="42"/><rect class="paper" x="22" y="0" width="56" height="16"/>'),
    chair: part('chair', '0 0 100 100',
      '<path d="M24 26V7H76V26"/><path d="M26 28Q36 20 50 20Q64 20 74 28"/>' +
      '<path class="paper" d="M28 28 21 94Q21 98 25 98H75Q79 98 79 94L72 28"/>'),
    underfloor: part('underfloor', '0 0 100 100',
      '<rect class="paper" width="100" height="100"/><path d="M3 3 97 97M97 3 3 97"/>'),
    hanger: part('hanger', '0 0 100 25', `<line x1="2" y1="12.5" x2="98" y2="12.5"/>${hangers}`),
    // 押入れの襖。Madoris では箱（壁厚の枠）を CSS の border で描いているので、枠は壁として別に描く。
    fusuma: part('fusuma', '0 0 100 100',
      '<line x1="0" y1="55" x2="50" y2="55"/><line x1="50" y1="45" x2="100" y2="45"/><line x1="50" y1="22" x2="50" y2="78"/>'),
    // 折れ戸の扉（クローゼット）。
    closetDoor: part('closet-door', '0 0 100 40',
      '<polyline points="0,0 9,40 18,0"/><polyline points="82,0 91,40 100,0"/>'),

    // --- 印刷シートに無いため、Web 側の線画を白黒にして使うもの ---
    bed: part('bed', '0 0 1.32 .6', '<rect class="paper" width="1.32" height=".6" rx=".04"/><path d="M.34 0V.6"/>'),
    sofa: part('sofa', '0 0 1.2 .48', '<rect class="paper" width="1.2" height=".48" rx=".08"/><path d="M.12 .12H1.08"/>'),
    desk: part('desk', '0 0 1.25 .55', '<path class="paper" d="M0 0H1.25V.55H.85V.32H0Z"/>'),
    table: part('table', '0 0 1.3 .52', '<ellipse class="paper" cx=".65" cy=".26" rx=".6" ry=".25"/>')
  };

  // ここから下は壁の開口。座標は「壁の中心線が y=0、x=0 から右へ伸びる」向きで、
  // 呼び出し側が translate / rotate で実際の壁へ合わせる。width は開口幅、wall は壁厚。
  // side は開く向き（-1 = 上側、1 = 下側、0 = 弧を描かず開口だけ）。
  function opening(width, wall) {
    // 壁の縁の描き残しを隠すため、壁厚より少しだけ厚く塗る。
    return `<rect class="part-paper" x="0" y="${-wall*.6}" width="${width}" height="${wall*1.2}"/>`;
  }
  // 片開き戸（Madoris single_door）。開口の中央に短い縦線、扉板は開口の右端から壁に直交。
  function door(width, wall, side = -1) {
    const face = -wall / 2;
    const swing = side ? `<path class="door-swing" d="M0 ${face}A${width} ${width} 0 0 1 ${width} ${face - width}V${face}"/>` : '';
    return `${opening(width, wall)}<g class="part" transform="scale(1 ${-(side || -1)})">
      <path d="M0 0H${width}M${width/2} ${-wall/2}V${wall/2}"/>${swing}
    </g>`;
  }
  // 両開き戸（Madoris exit）。左右の扉板が中央で出会う。
  function doubleDoor(width, wall, side = -1) {
    const face = -wall / 2, leaf = width / 2;
    return `${opening(width, wall)}<g class="part" transform="scale(1 ${-side})">
      <path d="M0 0H${width}"/>
      <path class="door-swing" d="M0 ${face}V${face - leaf}A${leaf} ${leaf} 0 0 1 ${leaf} ${face}"/>
      <path class="door-swing" d="M${width} ${face}V${face - leaf}A${leaf} ${leaf} 0 0 0 ${leaf} ${face}"/>
    </g>`;
  }
  // 引き違いの腰高窓（Madoris waist_high_window）。左右の障子を壁厚の中で前後にずらす。
  function slidingWindow(width, wall) {
    const half = width / 2, step = wall / 5;
    return `${opening(width, wall)}<g class="part">
      <path d="M0 ${-step}H${half + step}M0 ${-step*2}H${half + step}"/>
      <path d="M${half - step} ${step}H${width}M${half - step} ${step*2}H${width}"/>
      <path d="M0 ${-wall/2}V${wall/2}M${width} ${-wall/2}V${wall/2}"/>
    </g>`;
  }
  return {...furniture, door, doubleDoor, window: slidingWindow};
})();
