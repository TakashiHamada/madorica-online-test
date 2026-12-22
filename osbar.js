// 画面下端のOSバー（タスクバー）。進行度の表示と、バーのボタンから開く小窓に共通の動き。見た目は osbar.css。
// 小窓の中身は、スタートメニューが start-menu.js、ヒントが hint.js、音量が volume-control.js。
const osbar = $('#osbar');

// ボタンを押すと開閉する小窓にする。窓の中で Esc を押すと閉じ、ボタンにフォーカスを戻す。
//   onToggle(open, changed): 開いた・閉じた直後に呼ぶ。changed は、開閉の状態が実際に変わったか。
//   closesOutside: 窓の外を押したときにも閉じるか。
// 返す setOpen(open) で開閉し、dismiss() は閉じてボタンにフォーカスを戻す。
function osbarPopup(button, panel, onToggle, {closesOutside = false} = {}) {
  function setOpen(open) {
    const changed = open === panel.hidden;
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    onToggle(open, changed);
  }
  function dismiss() {
    setOpen(false);
    button.focus();
  }
  button.onclick = () => setOpen(panel.hidden);
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    // 通話画面（モーダル）の Esc の既定動作も止める。
    event.preventDefault();
    dismiss();
  });
  if (closesOutside) {
    document.addEventListener('pointerdown', event => {
      if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) setOpen(false);
    });
  }
  return {setOpen, dismiss};
}

// 進行度を「N / 全体」で出してクッキーに覚え、段階が変わればヒントを隠す。index は content.js の game.progress.stages の並び順（0始まり）。
function showProgress(index) {
  const total = game.progress.stages.length;
  const number = $('#progress-number');
  number.innerHTML = `${index + 1}<span> / </span>${total}`;
  number.setAttribute('aria-label', `進行度 全${total}中${index + 1}`);
  $('#progress-start').value = index;
  hintWindow.setStage(index);
  saveProgress(index);
}
const showCurrentProgress = () => showProgress(progressIndex(state.phase, state));
// 筆記の途中で、魔法就職のURLを教わったときと魔法就職の鍵を開けたときに呼ぶ。合格した後の進行度は動かさない。
function updateWrittenProgress() {
  if (state.phase === 'written' || state.phase === 'failed') showCurrentProgress();
}
