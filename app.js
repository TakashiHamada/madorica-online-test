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
// 始める段階（0始まり）。指定がないか範囲外なら最初から。
function requestedStart() {
  const number = Number(urlParams.get('start'));
  return debugMode && Number.isInteger(number) && number >= 1 && number <= game.progress.stages.length ? number - 1 : 0;
}

// クリア画面と隠しの後日談の「最初から遊ぶ」。進行の状態は読み込み直すとすべて消えるので、途中開始の指定だけを外して開き直す。
function restartGame() {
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

if (debugMode) showDebugMenu();
drawIcons(document);
startAt(requestedStart());
