// 画面下端のOSバー（タスクバー）に出す進行度。見た目は osbar.css。
// バーから開くヒントは hint.js、スタートメニューは spell-cast.js、音量は volume-control.js。
const osbar = $('#osbar');

// 進行度を「N / 全体」で出し、ヒントもその場面のものに替える。index は content.js の game.progress.stages の並び順（0始まり）。
function showProgress(index) {
  const total = game.progress.stages.length;
  const number = $('#progress-number');
  number.innerHTML = `${index + 1}<span> / </span>${total}`;
  number.setAttribute('aria-label', `進行度 全${total}中${index + 1}`);
  $('#progress-start').value = index;
  hintWindow.show(index);
}
const showCurrentProgress = () => showProgress(progressIndex(state.phase, state));
// 筆記の途中で、魔法就職のURLを教わったときと口コミの鍵を開けたときに呼ぶ。合格した後の進行度は動かさない。
function updateWrittenProgress() {
  if (state.phase === 'written' || state.phase === 'failed') showCurrentProgress();
}
