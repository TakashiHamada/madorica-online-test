// 習得した魔法は再受験しても保持する。効果は使った場所ごとに管理する。
// 魔法文字を訳す魔法はない。魔法文字はコピーしてメッセージに送ると、同期が意味を教えてくれる（chat.js）。
const learnedSpells = new Set();
// 魔法の効果で開いた場所。カギアケールは覚えただけでは効かず、そのページを開いたままスタートメニューから使うと開く。
//   'jobsite'：魔法就職の口コミの続き（app.js の unlockJobsite）
const unlockedPlaces = new Set();

function messageSpell(text) {
  return Object.keys(game.spells).find(id => text.includes(game.spells[id]));
}

function castButton(id) {
  return `<button type="button" class="cast" data-cast="${id}">${game.spells[id]}を使う</button>`;
}

// reveal は鍵を開けた瞬間の描き直しだけ true。続きを .voice-rest で包み、ふわっと現れる演出を付ける（style.css）。
function jobsitePage({reveal = false} = {}) {
  const site = game.jobsite;
  // 口コミは最初から日本語。続きだけ、魔法就職のページでカギアケールを使うまでページに出力しない。
  const unlocked = unlockedPlaces.has('jobsite');
  const tabs = site.tabs.map(name => {
    const active = name === '口コミ';
    return `<button type="button" ${active ? 'aria-current="page"' : 'disabled'}>${name}</button>`;
  }).join('');
  const reviews = site.voices.map(({category, author, title, lead, rest}) => `
    <article class="voice">
      <b>${category}　${author}</b>
      <h2>${title}</h2>
      <p>${!unlocked ? lead : reveal ? `${lead}<span class="voice-rest">${rest}</span>` : lead + rest}</p>
      ${unlocked ? '' : `<div class="locked">🔒 ${site.locked}</div>`}
    </article>`).join('');
  return `<div class="jobsite">
    <header class="js-mast" data-assemble="header"><div class="js-brand">${icon('hat')}${site.name}</div><small>${site.tagline}</small></header>
    <div class="js-body">
      <section class="js-company" data-assemble>
        <h1>${site.company}</h1>
        <nav>${tabs}</nav>
      </section>
      <section class="js-voices" data-assemble="late">${reviews}</section>
    </div>
  </div>`;
}
