// 魔法就職のページ（先輩たちの口コミサイト）。同期のメッセージのURLから、ブラウザの新しいタブで開く。
// 投稿は全部で4件。最初は2件だけが公開されていて、このページを開いたままカギアケールを使うと、非公開の2件も現れる。
// 原稿は content.js の game.jobsite、見た目は jobsite.css。

// 非公開の投稿があることだけを知らせる1行。
const lockedNotice = () => {
  const {locked, voices} = game.jobsite;
  return locked.replace('{count}', voices.filter(({hidden}) => hidden).length);
};

// 鍵が開くまで、非公開の投稿は題名も本文もページのどこにも書き込まない。
// reveal は鍵を開けた瞬間の描き直しだけ true。非公開だった投稿に、順にふわっと現れる演出（.revealing）を付ける。
function jobsitePage({reveal = false} = {}) {
  const site = game.jobsite;
  const {revealDuration, revealStagger} = game.spells.unlock;
  const tabs = site.tabs.map(name => {
    const active = name === '口コミ';
    return `<button type="button" ${active ? 'aria-current="page"' : 'disabled'}>${name}</button>`;
  }).join('');
  const post = ({category, author, title, text}, attributes) => `
    <article ${attributes}>
      <b>${category}　${author}</b>
      <h2>${title}</h2>
      <p>${text}</p>
    </article>`;
  const open = site.voices.filter(({hidden}) => !hidden).map(voice => post(voice, 'class="voice"'));
  const hidden = !state.jobsiteUnlocked ? [`<p class="locked">${icon('lock')} ${lockedNotice()}</p>`]
    : site.voices.filter(({hidden}) => hidden).map((voice, i) =>
      post(voice, reveal ? `class="voice revealing" style="--reveal-delay:${i * revealStagger}ms"` : 'class="voice"'));
  return `<div class="jobsite" style="--reveal-duration:${revealDuration}ms">
    <header class="js-mast" data-assemble="header"><div class="js-brand">${icon('hat', true)}${site.name}</div><small>${site.tagline}</small></header>
    <div class="js-body">
      <section class="js-company" data-assemble>
        <h1>${site.company}</h1>
        <nav>${tabs}</nav>
      </section>
      <section class="js-voices" data-assemble="late">${[...open, ...hidden].join('')}</section>
    </div>
  </div>`;
}

// enter は初めて開くときだけ true。鍵を開けて描き直すときは段階描画をせず、読んでいた位置のまま reveal で投稿を足す。
function renderJobsite({enter = false, reveal = false}) {
  const view = tabViews.jobsite;
  const scroll = view.scrollTop;
  setPageEnter(view, enter);
  view.innerHTML = jobsitePage({reveal});
  drawIcons(view);
  view.scrollTop = scroll;
  // 現れるところを見逃さないよう、増えた投稿が見える位置まで送る。
  if (reveal) view.querySelector('.revealing').scrollIntoView({block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth'});
}
// 同期のメッセージのURLから開く。
function openJobsite() {
  const firstOpen = revealTab('jobsite');
  showTab('jobsite');
  // 初めて開くときは、表示してから描くことで段階描画を再生する。
  if (firstOpen) renderJobsite({enter: true});
  bringForward('browser');
}
// このページを開いたままカギアケールを使ったとき（spell-cast.js）。非公開だった投稿が現れ、進行度が進む。
function unlockJobsite() {
  state.jobsiteUnlocked = true;
  renderJobsite({reveal: true});
  updateAddress();
  updateWrittenProgress();
}
