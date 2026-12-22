// 起動。ほかのすべてのファイルのあとに読み込み、最初の場面を出す。
// デバッグ用の途中開始：?debug（または content.js の progress.debug）でOSバーにメニューを出し、&start=番号 の場面から始める。
const urlParams = new URLSearchParams(location.search);
const debugMode = game.progress.debug || urlParams.has('debug');

// メニューで選んだ場面から始める。その場で切り替えると、会話や通話のタイマーが新しい場面に割り込むため、必ず読み込み直す。
function showDebugMenu() {
  const select = $('#progress-start');
  select.replaceChildren(...game.progress.stages.map((stage, i) => new Option((i + 1) + '. ' + stage.label, i)));
  $('#progress-debug').hidden = false;
  $('#progress-debug').onsubmit = event => {
    event.preventDefault();
    urlParams.set('start', Number(select.value) + 1);
    location.search = urlParams.toString();
  };
}
// 途中開始で指定された段階（0始まり）。指定がないか範囲外なら null。
function requestedStart() {
  const number = Number(urlParams.get('start'));
  return debugMode && Number.isInteger(number) && number >= 1 && number <= game.progress.stages.length ? number - 1 : null;
}

// クリア画面と隠しの後日談の「最初から遊ぶ」。覚えている段階を最初に戻し、途中開始の指定を外して開き直す。
function restartGame() {
  saveProgress(0);
  urlParams.delete('start');
  const query = urlParams.toString();
  location.href = location.pathname + (query && '?' + query);
}

// 進行度の index 番目の段階から始める。そこまでに済んでいるはずの会話・回答・魔法をそろえてから、場面を出す。
function startAt(index) {
  const {id, spells = []} = game.progress.stages[index];
  const reached = stage => index >= stageIndex(stage);
  spells.forEach(spell => state.learnedSpells.add(spell));
  // 非公開の口コミを読む段階からは、魔法就職の鍵も開けた状態で始める。
  state.jobsiteUnlocked = reached('jobsite2');
  if (reached('consult')) {
    state.attempts = 1;
    restoreChat(reached('jobsite1'));
  }
  if (reached('practical1')) {
    state.answers = game.questions.map(([, , correct]) => correct ?? game.sequence.at(-1));
    state.history = [...game.sequence];
  }
  if (reached('hired')) enterPhase('hired');
  else if (reached('practical1')) {
    state.practicalStep = index - stageIndex('practical1');
    enterPhase('practical');
  }
  // 筆記の途中の段階は、不合格画面ではなく回答前の筆記から始める。
  else enterPhase(reached('written') ? 'written' : 'home');

  if (id === 'hired') setTimeout(startCall, game.timing.hired);
  if (reached('ending')) {
    openCall();
    showEnding();
  }
  if (reached('epilogue')) showAfterStory();
}

// 途中まで進めて開き直したとき、続きから始めるか最初から始めるかを選んでもらう。index は覚えている段階。
// 場面を出すと覚えている段階が書き換わるため、選ぶまでは何も始めない。Esc などで閉じたときは続きから始める。
function askResume(index) {
  const {stages} = game.progress;
  const dialog = $('#resume');
  $('#resume-heading').textContent = game.resume.heading;
  $('#resume-stage').textContent = `${stages[index].label}（${index + 1} / ${stages.length}）`;
  $('#resume-continue').textContent = game.resume.continueLabel;
  $('#resume-restart').textContent = game.restartLabel;
  dialog.addEventListener('close', () => startAt(dialog.returnValue === 'restart' ? 0 : index), {once: true});
  dialog.showModal();
}

if (debugMode) showDebugMenu();
drawIcons(document);
const requested = requestedStart();
const resumable = savedProgress();
if (requested === null && resumable > 0) askResume(resumable);
else startAt(requested ?? 0);
