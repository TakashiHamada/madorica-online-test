function writtenPlan() {
  return `<div class="plan-controls">
    <button type="button" data-zoom="-1" aria-label="間取り図を縮小" disabled>−</button>
    <output>100%</output>
    <button type="button" data-zoom="1" aria-label="間取り図を拡大">＋</button>
  </div>
  <div class="written-plan" tabindex="0" aria-label="問４の間取り図">
    <img src="assets/written-plan.png" width="1040" height="890" draggable="false"
      alt="中庭を囲む平屋の間取り図。各部屋や廊下、駐車場に魔法文字が記されている。">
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
  plan.querySelector('img').style.width = scale * 100 + '%';
  plan.scrollLeft = centerX - plan.clientWidth / 2;
  plan.scrollTop = centerY - plan.clientHeight / 2;
  controls.querySelector('output').value = Math.round(scale * 100) + '%';
  controls.firstElementChild.disabled = scale === 1;
  controls.lastElementChild.disabled = scale === max;
}
