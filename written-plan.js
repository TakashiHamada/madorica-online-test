// 元図の座標で魔法文字を配置する。両方の廊下に同じ選択肢を使う。
const planLabels = [
  // 部屋、選択肢、中心X、中心Y、幅
  ['トイレ', 5, 396, 186, 52],
  ['廊下', 2, 516, 272, 68],
  ['廊下', 2, 704, 450, 55],
  ['主寝室', 4, 810, 229, 78],
  ['WIC', 1, 702, 182, 52],
  ['駐車場', 3, 847, 780, 64]
];

function writtenCourtyard() {
  const {courtyard} = floorplans.levels.at(-1);
  // マスの境界のうち、外周にだけ壁を引く。
  const walls = [];
  for (const cell of courtyard) {
    const [x, y] = cell.split(',').map(Number);
    if (!courtyard.has([x, y-1].join())) walls.push(`M${x},${y}h1`);
    if (!courtyard.has([x, y+1].join())) walls.push(`M${x},${y+1}h1`);
    if (!courtyard.has([x-1, y].join())) walls.push(`M${x},${y}v1`);
    if (!courtyard.has([x+1, y].join())) walls.push(`M${x+1},${y}v1`);
  }
  // 元図の植栽と中庭の表記を残し、枠の外側には廊下の床を敷く。
  return `<defs>
    <pattern id="hall-floor" width="14" height="14" patternUnits="userSpaceOnUse">
      <rect width="14" height="14" fill="white"/><path d="M0 0V14" stroke="#dedede"/>
    </pattern>
    <clipPath id="garden"><path transform="translate(343 256) scale(38.5)" d="${floorplans.areaPath(courtyard)}"/></clipPath>
  </defs>
  <rect x="356" y="284" width="320" height="290" fill="url(#hall-floor)"/>
  <use href="#original-plan" clip-path="url(#garden)"/>
  <g transform="translate(343 256) scale(38.5)" stroke-linecap="square" stroke="#292929" stroke-width=".26">
    <path id="garden-walls" d="${walls.join('')}"/>
    <use href="#garden-walls" stroke="#aaa" stroke-width=".18"/>
  </g>
  <path d="M357 574H675" stroke="#454545" stroke-width="2"/>`;
}

function writtenPlan() {
  const options = game.questions.at(-1)[1];
  const labels = planLabels.map(([, number, x, y, width]) => `
    <g transform="translate(${x} ${y})">
      <rect x="${-width/2}" y="-10" width="${width}" height="20" fill="white"/>
      <text text-anchor="middle" y="6" textLength="${width-4}" lengthAdjust="spacingAndGlyphs">${options[number-1]}</text>
    </g>`).join('');
  return `<div class="plan-controls">
    <button type="button" data-zoom="-1" aria-label="間取り図を縮小" disabled>−</button>
    <output>100%</output>
    <button type="button" data-zoom="1" aria-label="間取り図を拡大">＋</button>
  </div>
  <div class="written-plan" tabindex="0" aria-label="問４の間取り図">
    <svg viewBox="0 0 1040 890" role="img" aria-label="中庭を囲む平屋の間取り図。${planLabels.map(([name, n]) => name + ' ' + options[n-1]).join('、')}">
      <image id="original-plan" href="assets/written-plan.png" width="1040" height="890"/>
      ${writtenCourtyard()}
      ${labels}
    </svg>
  </div>`;
}

function zoomWrittenPlan(button) {
  const controls = button.parentElement;
  const plan = controls.nextElementSibling;
  const {step, max} = game.planZoom;
  const current = Number(plan.dataset.scale || 1);
  const scale = Math.max(1, Math.min(max, current * step ** Number(button.dataset.zoom)));
  const centerX = (plan.scrollLeft + plan.clientWidth / 2) * scale / current;
  const centerY = (plan.scrollTop + plan.clientHeight / 2) * scale / current;
  plan.dataset.scale = scale;
  plan.querySelector('svg').style.width = scale * 100 + '%';
  plan.scrollLeft = centerX - plan.clientWidth / 2;
  plan.scrollTop = centerY - plan.clientHeight / 2;
  controls.querySelector('output').value = Math.round(scale * 100) + '%';
  controls.firstElementChild.disabled = scale === 1;
  controls.lastElementChild.disabled = scale === max;
}
