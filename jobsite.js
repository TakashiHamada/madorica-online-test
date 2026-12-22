// 魔法就職のページ（先輩たちの口コミサイト）。同期のメッセージのURLから、ブラウザの新しいタブで開く。
// 口コミは最初から日本語で読めるが、続きには鍵がかかっていて、このページを開いたままカギアケールを使うと読める。
// 原稿は content.js の game.jobsite、見た目は jobsite.css。

// 鍵が開くまで、続き（rest）はページのどこにも書き込まない。
// reveal は鍵を開けた瞬間の描き直しだけ true。続きを .voice-rest で包み、ふわっと現れる演出を付ける。
function jobsitePage({reveal = false} = {}) {
  const site = game.jobsite;
  const unlocked = state.jobsiteUnlocked;
  const tabs = site.tabs.map(name => {
    const active = name === '口コミ';
    return `<button type="button" ${active ? 'aria-current="page"' : 'disabled'}>${name}</button>`;
  }).join('');
  const reviews = site.voices.map(({category, author, title, lead, rest}) => `
    <article class="voice">
      <b>${category}　${author}</b>
      <h2>${title}</h2>
      <p>${!unlocked ? lead : reveal ? `${lead}<span class="voice-rest">${rest}</span>` : lead + rest}</p>
      ${unlocked ? '' : `<div class="locked">${icon('lock')} ${site.locked}</div>`}
    </article>`).join('');
  return `<div class="jobsite" style="--reveal-duration:${game.spells.unlock.revealDuration}ms">
    <header class="js-mast" data-assemble="header"><div class="js-brand">${icon('hat', true)}${site.name}</div><small>${site.tagline}</small></header>
    <div class="js-body">
      <section class="js-company" data-assemble>
        <h1>${site.company}</h1>
        <nav>${tabs}</nav>
      </section>
      <section class="js-voices" data-assemble="late">${reviews}</section>
    </div>
  </div>`;
}

// enter は初めて開くときだけ true。鍵を開けて描き直すときは段階描画をせず、読んでいた位置のまま reveal で続きだけを出す。
function renderJobsite({enter = false, reveal = false}) {
  const view = tabViews.jobsite;
  const scroll = view.scrollTop;
  setPageEnter(view, enter);
  view.innerHTML = jobsitePage({reveal});
  drawIcons(view);
  view.scrollTop = scroll;
}
// 同期のメッセージのURLから開く。
function openJobsite() {
  const firstOpen = revealTab('jobsite');
  showTab('jobsite');
  // 初めて開くときは、表示してから描くことで段階描画を再生する。
  if (firstOpen) renderJobsite({enter: true});
  bringForward('browser');
}
// このページを開いたままカギアケールを使ったとき（spell-cast.js）。口コミの続きが現れ、進行度が進む。
function unlockJobsite() {
  state.jobsiteUnlocked = true;
  renderJobsite({reveal: true});
  updateAddress();
  updateWrittenProgress();
}
