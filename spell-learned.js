// 魔法を覚えたとき。同期の発言の魔法の名前（chat-window.js）を押すと覚え、説明のダイアログを出す。
// ダイアログの表示中は、魔法を使う左下のスタートボタンを矢印で指す。見た目は spell-learned.css。
const spellDialog = $('#spell-learned');
const spellPointer = spellDialog.querySelector('.spell-pointer');

// entry はボタンのあった発言。その下に「使えるようになりました」と出す。
function learnSpell(id, entry) {
  if (state.learnedSpells.has(id)) return;
  state.learnedSpells.add(id);
  for (const button of document.querySelectorAll(`[data-learn="${id}"]`)) button.disabled = true;
  const notice = create('div', {className: 'learned', textContent: game.spells[id] + 'が使えるようになりました'});
  entry.append(notice);
  notice.scrollIntoView({block: 'nearest'});
  startMenu.markNew();
  // トビダースは覚えた時点で、実技の最終問題の盤面に効く。
  if (id === 'expand') practicalPuzzle.expandLearned();
  showSpellDialog(id);
}
function showSpellDialog(id) {
  // 題名は魔法の種類と名前（例：解錠魔法　カギアケール）。幅が足りないときは種類と名前の間で折り返す。
  const [type, name] = [game.spellCasts[id].type, game.spells[id]].map(text => create('span', {textContent: text}));
  $('#spell-title').replaceChildren(type, '　', name);
  $('#spell-description').textContent = game.spellEffects[id];
  $('#spell-guide').textContent = game.spellGuide;
  spellDialog.showModal();
  pointToStartButton();
  playSound('spellLearned');
}
// OSバーが隠れている（狭い画面でソフトキーボードが出ている）ときは矢印を出さない。
function pointToStartButton() {
  const rect = $('#start-button').getBoundingClientRect();
  spellPointer.hidden = rect.width === 0;
  spellPointer.style.setProperty('--pointer-x', rect.left + rect.width / 2 + 'px');
  spellPointer.style.setProperty('--pointer-y', rect.top + 'px');
}
addEventListener('resize', () => { if (spellDialog.open) pointToStartButton(); });
$('#dismiss-spell').onclick = () => {
  playSound('spellDialogClose');
  spellDialog.close();
};
