// 採用後の社長の電話と、そのあとのクリア画面・隠しの後日談。画面いっぱいのダイアログ #call の中で進む。
// 電話は字幕だけで進行する。台詞と時間は content.js の game.call、クリア画面と後日談のページは ending.js。
// #call の data-scene は今の場面（phone：電話、ending：クリア画面、after-story：隠しの後日談、空：暗転中）。
// タスケール（spell-cast.js）は、これを見てクリア画面かどうかを判断する。
const call = $('#call');
// 場面の中身を描くところ。#call の中のOSバーや魔法の演出を消さないよう、描き直すのはこの中だけにする。
const callScreen = call.querySelector('.call-screen');

// #call はモーダルで画面を覆うため、開いたらOSバーを中へ移し、ヒントや魔法を使えるようにする。
function openCall() {
  call.showModal();
  call.append(osbar);
  // 移すとヒントの本文のスクロール位置が先頭に戻るため、元に戻す。
  hintWindow.restoreScroll();
}
// 一度始まったら最後まで閉じない。閉じると電話に出られず、先へ進めなくなる。
// Esc などで閉じる操作は、index.html の closedby="none" で受け付けないようにしている。
// それに対応していないブラウザーでは cancel を止める。続けて押すとそれでも閉じるので、そのときは開き直す。
call.oncancel = event => event.preventDefault();
call.onclose = openCall;

// 場面を切り替える。scene の種類は上の説明のとおり。
function showScene(scene, html = '') {
  stopRinging();
  call.dataset.scene = scene;
  callScreen.innerHTML = html;
}
// 暗転させ、しばらくしてから次の場面を出す。
function blackout(next) {
  showScene('');
  setTimeout(next, game.timing.blackout);
}

// ---- 社長の電話 ----
// 採用画面がゆっくり暗くなり、真っ黒になってしばらくしてから着信する（いきなり暗転すると怖いため）。
function startCall() {
  const {fadeOut, darkBeforeRing, caller} = game.call;
  showScene('');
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
  showScene('phone', `<section class="phonebody">
    <small class="micro">${status}</small><div class="avatar">${icon('house', true)}</div>
    <h2>${game.call.name}</h2><p>${text}</p>
    <div class="responses">${answers.map(answer => `<button>${answer}</button>`).join('')}</div>
  </section>`);
  drawIcons(callScreen);
  callScreen.querySelectorAll('button').forEach(button => {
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
  const phoneBody = callScreen.querySelector('.phonebody');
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
  showScene(scene, html);
  call.scrollTop = 0;
  callScreen.querySelector('.ending').focus({preventScroll: true});
}
// クリア画面。ここで一旦ゲームはおしまいで、Switch 2版の案内につなぐ。
function showEnding() {
  // デバッグ中（?debug）は、電話から進んできた場合も含め、クリア画面に着いた時点でタスケールを覚えた状態にして、
  // 隠しの後日談をすぐ試せるようにする。新しく覚えたときは、スタートボタンを光らせて知らせる。
  if (debugMode && !state.learnedSpells.has('rescue')) {
    state.learnedSpells.add('rescue');
    startMenu.markNew();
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
