// 習得した魔法は再受験しても保持する。効果は使った場所ごとに管理する。
const learnedSpells = new Set();

function messageSpell(text) {
  return Object.keys(game.spells).find(id => text.includes(game.spells[id]));
}

function castButton(id) {
  return `<button type="button" class="cast" data-cast="${id}">${game.spells[id]}を使う</button>`;
}

// 翻訳と解錠は覚えた瞬間から有効。どちらを先に覚えても効果が残る。
function nextJobsiteSpell() {
  if (!learnedSpells.has('translate')) return 'translate';
  if (!learnedSpells.has('unlock')) return 'unlock';
  return null;
}

function spellEffect(id) {
  if (id === 'unlock' && !learnedSpells.has('translate')) return game.spellEffects.unlockFirst;
  if (id === 'translate' && learnedSpells.has('unlock')) return game.spellEffects.translateLast;
  return game.spellEffects[id];
}

// 同じ文字は常に同じ記号で表示。未解錠の続きはページに出力しない。
function jobsiteSymbols(text) {
  const symbols = game.jobsite.symbols;
  return Array.from(text, ch => ch === ' ' ? ch : symbols[ch.codePointAt(0) % symbols.length]).join('');
}

function jobsitePage() {
  const site = game.jobsite;
  const unlocked = learnedSpells.has('unlock');
  const show = learnedSpells.has('translate') ? text => text : jobsiteSymbols;
  const tabs = site.tabs.map(name => {
    const active = name === '口コミ';
    return `<button type="button" ${active ? 'aria-current="page"' : 'disabled'}>${show(name)}</button>`;
  }).join('');
  const reviews = site.voices.map(({category, author, title, lead, rest}) => `
    <article class="voice">
      <b>${show(category)}　${show(author)}</b>
      <h2>${show(title)}</h2>
      <p>${show(unlocked ? lead + rest : lead)}</p>
      ${unlocked ? '' : `<div class="locked">🔒 ${show(site.locked)}</div>`}
    </article>`).join('');
  return `<div class="jobsite">
    <div class="site-action">${nextJobsiteSpell() ? '<button type="button" class="consult">同期に相談する</button>' : ''}</div>
    <header class="js-mast"><div class="js-brand">${icon('hat')}${show(site.name)}</div><small>${show(site.tagline)}</small></header>
    <div class="js-body">
      <section class="js-company">
        <h1>${show(site.company)}</h1>
        <nav>${tabs}</nav>
      </section>
      <section class="js-voices">${reviews}</section>
    </div>
  </div>`;
}
