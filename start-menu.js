// 画面左下のスタートボタンとメニュー。覚えた魔法を並べ、選ぶとその魔法を使う（spell-cast.js）。
// 文言は content.js の game.startMenu と game.spells、見た目は start-menu.css。
const startMenu = (() => {
  const button = $('#start-button');
  const menu = $('#start-menu');
  const empty = menu.querySelector('.start-empty');
  menu.querySelector('.start-band').textContent = game.startMenu.brand;
  menu.querySelector('h2').textContent = game.startMenu.heading;
  empty.textContent = game.startMenu.empty;

  const {dismiss} = osbarPopup(button, menu, open => {
    if (!open) return;
    menu.querySelector('.start-spells').replaceChildren(...Object.keys(game.spells).map(menuItem));
    empty.hidden = state.learnedSpells.size > 0;
    button.classList.remove('has-new');
    menu.querySelector('.start-spell:enabled')?.focus();
  }, {closesOutside: true});
  button.addEventListener('click', () => playSound('menuToggle'));

  // 魔法1つぶんの行。覚えていない魔法は名前を伏せ、選べないようにする。
  function menuItem(id) {
    const {name, summary} = game.spells[id];
    const learned = state.learnedSpells.has(id);
    const mark = create('i');
    mark.dataset.icon = learned ? id : 'lock';
    mark.dataset.large = '';
    drawIcon(mark);
    const text = create('span', {}, create('b', {textContent: learned ? name : game.startMenu.unknown}));
    if (learned) text.append(create('small', {textContent: summary}));
    const entry = create('button', {type: 'button', className: 'start-spell', disabled: !learned}, mark, text);
    entry.setAttribute('role', 'menuitem');
    if (learned) {
      entry.onclick = () => {
        dismiss();
        castSpell(id);
      };
    }
    const item = create('li', {}, entry);
    item.setAttribute('role', 'none');
    return item;
  }
  // 上下の矢印キーで、覚えた魔法の間を移る。端まで来たら反対の端へ回る。
  menu.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...menu.querySelectorAll('.start-spell:enabled')];
    const next = items.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
    items.at(next % items.length)?.focus();
  });

  // 新しく魔法を覚えたら、メニューを開くまでスタートボタンを光らせる。
  function markNew() {
    button.classList.add('has-new');
  }
  return {markNew};
})();
