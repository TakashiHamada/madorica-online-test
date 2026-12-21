// ゲーム内ブラウザ。タブの切り替えと追加、URL欄、画面移動の演出を受け持つ。
// ページの中身は site.js（マドリカ不動産のサイト）と jobsite.js（魔法就職）。枠の見た目は style.css。
// タブは進行に合わせて増える：マドリカ不動産 → Web試験（受験開始）→ 魔法就職（同期のURL）→ 実技試験（Web試験合格後）。
const viewport = $('#viewport');
// マドリカ不動産のサイトのタブごとのページ。3つとも #viewport の中にあり、表示中のタブのものだけを出す。
const pages = { madorica: $('#home-page'), written: $('#written-page'), practical: $('#practical-page') };
// タブごとの表示領域（スクロールする枠）。
const tabViews = { madorica: viewport, written: viewport, practical: viewport, jobsite: $('#jobsite-view') };
// 裏に回ったタブのスクロール位置。#viewport を3つのタブで共有するので、タブごとに覚えておく。
const tabScroll = {};
// 開いたばかりで、まだページを描いていないタブ。最初に描くとき、真っ白な時間を挟む（setPageEnter）。
let newlyOpenedTab = null;

const tabButton = id => $(`.tab[data-tab="${id}"]`);
const isTabOpen = id => !tabButton(id).hidden;

// タブを増やす。新しく増えたら true、もう開いていたら false を返す。2つ目のタブが開くまでタブ行は出さない。
// 増えたタブは、幅が伸びて現れる（page-assemble.css の .tab.opening）。
function revealTab(id) {
  if (isTabOpen(id)) return false;
  const tab = tabButton(id);
  tab.hidden = false;
  tab.classList.add('opening');
  tab.addEventListener('animationend', () => tab.classList.remove('opening'), {once: true});
  newlyOpenedTab = id;
  $('.tabs').hidden = false;
  return true;
}

// タブを切り替える。隠すだけにして描き直さない。描き直すと、実技の途中の配置や筆記の回答途中のスクロール位置が失われるため。
function showTab(id) {
  if (id === state.tab) return;
  tabScroll[state.tab] = tabViews[state.tab].scrollTop;
  state.tab = id;
  // 非表示から戻すとアニメーションが最初から再生されるため、先に止めておく。
  setPageEnter(tabViews[id], false);
  viewport.hidden = !(id in pages);
  tabViews.jobsite.hidden = id !== 'jobsite';
  for (const [name, page] of Object.entries(pages)) page.hidden = name !== id;
  document.querySelectorAll('.tab').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.tab === id)));
  $('#browser').dataset.activeTab = id;
  tabViews[id].scrollTop = tabScroll[id] || 0;
  updateAddress();
}

// URL欄は表示中のタブに合わせる。サイトの各ページは描くときに data-path を付ける（site.js）。
// 錠前は、魔法就職のタブを表示していて、まだカギアケールで鍵を開けていない間だけ出す。
// 鍵を開けると錠前は爆発して消え（spell-cast.js）、それきり出ない。ほかのページにはもともと鍵がかかっていない。
function updateAddress() {
  const path = pages[state.tab]?.dataset.path;
  $('#url').textContent = state.tab === 'jobsite' ? game.jobsite.url
    : 'https://www.madorica.local/' + (path ? 'recruit/' + path : '');
  $('.address').classList.toggle('has-lock', state.tab === 'jobsite' && !state.jobsiteUnlocked);
}

// 昔のブラウザー風の段階描画（page-assemble.css）を、そのタブの次の描き直しで再生するかどうか。
// 画面移動のときだけ再生し、タブの切り替えや魔法を覚えたときの描き直しでは止める。
// dramatic は長い演出。採用が決まった画面だけで、物語の山場として使う。
// 組み上げが終わったら off に戻す。on のままだと、:focus-within で止めた区画からフォーカスが外れたときに
// 演出が最初から再生し直され、回答した問がちらつく。
// 新しく開いたタブのページを初めて描くときは、組み上げの前に真っ白な時間（blank）を挟み、読み込み中に見せる。
// 途中でタブを切り替えるなど、次の setPageEnter が来たら、待っている組み上げは取りやめる。
function setPageEnter(view, enter, dramatic = false) {
  const token = view.pageEnterToken = (view.pageEnterToken || 0) + 1;
  const blank = enter && newlyOpenedTab === state.tab && tabViews[newlyOpenedTab] === view ? newTabBlankTime() : 0;
  if (blank) newlyOpenedTab = null;
  view.dataset.pageEnter = !enter ? 'off' : blank ? 'blank' : 'on';
  view.dataset.pageRender = dramatic ? 'dramatic' : 'normal';
  if (!enter) return;
  // 描き込み（innerHTML）の後のフレームで、その時点の組み上げを集めて完了を待つ。
  // 途中で止められた演出も待てるよう allSettled にし、新しい画面移動が始まっていたら何もしない。
  const assemble = () => requestAnimationFrame(() => {
    const builds = view.getAnimations({subtree: true}).filter(animation => animation.animationName === 'page-assemble');
    Promise.allSettled(builds.map(animation => animation.finished)).then(() => {
      if (view.pageEnterToken === token) view.dataset.pageEnter = 'off';
    });
  });
  if (!blank) return assemble();
  setTimeout(() => {
    if (view.pageEnterToken !== token) return;
    view.dataset.pageEnter = 'on';
    assemble();
  }, blank);
}
// 新しいタブの真っ白な時間（ミリ秒）。page-assemble.css の --new-tab-blank-duration（ms で書く）。
function newTabBlankTime() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--new-tab-blank-duration')) || 0;
}

$('.tab[data-tab="jobsite"] span').textContent = game.jobsite.name;
document.querySelectorAll('.tab').forEach(tab => {
  tab.onclick = () => showTab(tab.dataset.tab);
});
