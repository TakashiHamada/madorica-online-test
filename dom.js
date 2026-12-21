// 画面を扱う小道具。ほかのファイルが読み込み時にも使うので、いちばん先に読み込む。
const $ = selector => document.querySelector(selector);

// 要素を作る。props は className・textContent・onclick などのプロパティにそのまま入れ、children を中に並べる。
function create(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

// スマホ向けの配置か。CSS の @media (max-width:760px), … と同じ条件なので、変えるときは両方を直すこと。
const mobile = matchMedia('(max-width:760px), (pointer:coarse) and (max-height:540px)');
// 端末の「視差効果を減らす」が選ばれているか。CSS の prefers-reduced-motion と同じ。
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
