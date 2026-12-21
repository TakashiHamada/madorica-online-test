// 採用後の社長の電話と、そのあとのクリア画面・隠しの後日談。画面いっぱいのダイアログ #call の中で進む。
// 電話は字幕だけで進行する。台詞と時間は content.js の game.call、クリア画面と後日談のページは ending.js。
// #call の data-scene は今の場面（phone：電話、ending：クリア画面、after-story：隠しの後日談、空：暗転中）。
// タスケール（spell-cast.js）は、これを見てクリア画面かどうかを判断する。
const call = $('#call');
call.oncancel = event => event.preventDefault();

// 通話・クリア画面・隠しの後日談はモーダルの #call が画面を覆うため、開いている間はOSバーを #call の中に置く。
// #call は innerHTML で描き直されるので、そのたびに入れ直す。
function openCall() {
  call.showModal();
  call.append(osbar);
  hintWindow.restoreScroll();
}
// 付け替えるとヒントの本文のスクロール位置が先頭に戻るため、そのたびに戻す。
new MutationObserver(() => {
  if (!call.open || osbar.parentElement === call) return;
  call.append(osbar);
  hintWindow.restoreScroll();
}).observe(call, {childList: true});
call.addEventListener('close', () => {
  document.body.prepend(osbar);
  hintWindow.restoreScroll();
});
// 暗転させ、しばらくしてから次の場面を出す。
function blackout(next) {
  stopRinging();
  call.dataset.scene = '';
  call.innerHTML = '';
  setTimeout(next, game.timing.blackout);
}

// ---- 社長の電話 ----
// 採用画面がゆっくり暗くなり、真っ黒になってしばらくしてから着信する（いきなり暗転すると怖いため）。
function startCall() {
  const {fadeOut, darkBeforeRing, caller} = game.call;
  call.dataset.scene = '';
  call.innerHTML = '';
  call.style.setProperty('--call-fade-out', fadeOut + 'ms');
  call.classList.add('fading-in');
  openCall();
  setTimeout(() => {
    call.classList.remove('fading-in');
    showPhone('着信中', caller, ['応答する'], () => askQuestion(0));
    startRinging();
  }, fadeOut + darkBeforeRing);
}
// 質問を順に出す。どれに答えても次へ進み、最後のあいさつのあと電話が切れて、クリア画面へ移る。
function askQuestion(index) {
  const {questions, choices, farewell, goodbye} = game.call;
  if (index < questions.length) {
    showPhone('通話中', questions[index], choices, () => askQuestion(index + 1));
    return;
  }
  showPhone('通話中', farewell, []);
  setTimeout(() => blackout(showEnding), goodbye);
}
function showPhone(status, text, answers, next) {
  stopRinging();
  call.dataset.scene = 'phone';
  call.innerHTML = `<section class="phonebody">
    <small class="micro">${status}</small><div class="avatar">${icon('house')}</div>
    <h2>${game.call.name}</h2><p>${text}</p>
    <div class="responses">${answers.map(answer => `<button>${answer}</button>`).join('')}</div>
  </section>`;
  drawIcon(call.querySelector('[data-icon]'));
  // 通話中はOSバーも #call の中にあるため、応答ボタンだけを対象にする。
  call.querySelectorAll('.responses button').forEach(button => {
    button.onclick = () => {
      playSound('callAnswer');
      next();
    };
  });
}
// 着信中は、電話の画面が少し震えて間を置く、を応答するまで繰り返す。
let ringTimer = null;
function startRinging() {
  if (reducedMotion.matches) return;
  const phoneBody = call.querySelector('.phonebody');
  const {shake, pause, distance} = game.call.ring;
  // CSS の登場アニメーション（transform）とぶつからないよう、translate で揺らす。
  const frames = [0, -1, 1, -1, 1, -1, 1, 0].map(side => ({translate: side * distance + 'px 0'}));
  ringTimer = setInterval(() => phoneBody.animate(frames, {duration: shake}), shake + pause);
}
function stopRinging() {
  clearInterval(ringTimer);
}

// ---- クリア画面と隠しの後日談 ----
// どちらも下へスクロールして読む1枚のページ。先頭から読み始める。
function showStoryPage(scene, html) {
  call.dataset.scene = scene;
  call.innerHTML = html;
  call.scrollTop = 0;
  call.querySelector('.ending').focus({preventScroll: true});
}
// クリア画面。ここで一旦ゲームはおしまいで、Switch 2版の案内につなぐ。
function showEnding() {
  // デバッグ中（?debug）は、電話から進んできた場合も含め、クリア画面に着いた時点でタスケールを覚えた状態にして、
  // 隠しの後日談をすぐ試せるようにする。新しく覚えたときは、スタートボタンを光らせて知らせる。
  if (debugMode && !state.learnedSpells.has('rescue')) {
    state.learnedSpells.add('rescue');
    spellMenu.markNew();
  }
  showProgress(stageIndex('ending'));
  playMusic('endingMusic');
  showStoryPage('ending', endingPage());
}
// クリア画面でタスケールを使ったとき（spell-cast.js）。暗転して隠しの後日談を出す。
// 魔法を続けて使っても一度だけ進むよう、クリア画面を出しているときだけ受け付ける。
function showAfterStory() {
  if (call.dataset.scene !== 'ending') return;
  showProgress(stageIndex('epilogue'));
  stopMusic();
  blackout(() => showStoryPage('after-story', afterStoryPage()));
}
