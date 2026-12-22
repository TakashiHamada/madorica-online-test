// 採用後の社長の電話と、そのあとのクリア画面・隠しの後日談。画面いっぱいのダイアログ #call の中で進む。
// 電話は字幕だけで進行する。台詞と時間は content.js の game.call、クリア画面と後日談のページは ending.js。
// #call の data-scene は今の場面（phone：電話、ending：クリア画面、after-story：隠しの後日談、空：暗転中）。
// タスケーテ（spell-cast.js）は、これを見てクリア画面かどうかを判断する。
const call = $('#call');
// 場面の中身を描き、スクロールさせるところ。#call の中のOSバーや魔法の演出を消さないよう、描き直すのはこの中だけにする。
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
    showPhone('着信中', caller, ['応答する'], () => askQuestion(0), {incoming: true});
    startRinging();
  }, fadeOut + darkBeforeRing);
}
// 質問を順に出す。どれに答えても次へ進み、最後のあいさつのあと電話が切れて、クリア画面へ移る。
function askQuestion(index) {
  const {questions, farewell, goodbye} = game.call;
  if (index < questions.length) {
    const {text, choices} = questions[index];
    showPhone('通話中', text, shuffleChoices(choices), () => askQuestion(index + 1));
    return;
  }
  showPhone('通話中', farewell, []);
  setTimeout(hangUp, goodbye);
}
// 選択肢をでたらめに並べ替える。
function shuffleChoices(choices) {
  const shuffled = [...choices];
  for (let last = shuffled.length - 1; last > 0; last--) {
    const picked = Math.floor(Math.random() * (last + 1));
    [shuffled[last], shuffled[picked]] = [shuffled[picked], shuffled[last]];
  }
  return shuffled;
}
// 電話の画面をゆっくり消して真っ黒にしてから、クリア画面へ移る。
function hangUp() {
  const {hangUpFade} = game.call;
  callScreen.querySelector('.phonebody').animate({opacity: [1, 0]}, {duration: hangUpFade, fill: 'forwards'});
  setTimeout(() => blackout(showEnding), hangUpFade);
}
// incoming は着信中か。スマホでは、着信中だけ波紋と丸い応答ボタンを出す（call.css の .incoming）。
function showPhone(status, text, answers, next, {incoming = false} = {}) {
  showScene('phone', `<section class="phonebody${incoming ? ' incoming' : ''}">
    <small class="micro">${status}</small><div class="avatar-frame"><div class="avatar">${presidentPhoto('')}</div></div>
    <h2>${game.call.name}</h2><p>${text}</p>
    <div class="responses">${answers.map(answer => `<button>${answer}</button>`).join('')}</div>
  </section>`);
  // 小さい画面では台詞と返事が収まらずスクロールするため、台詞が替わるたびに先頭から見せる。
  callScreen.scrollTop = 0;
  callScreen.querySelectorAll('button').forEach(button => {
    button.onclick = () => {
      playSound('callAnswer');
      next();
    };
  });
}
// 着信中は、電話の画面が左右に細かく傾いてブルブル震え、間を置く、を応答するまで繰り返す。
// スマホでは画面いっぱいに出していて傾けると崩れて見えるため、震わせず、CSS の波紋で着信を伝える。
let ringTimer = null;
function startRinging() {
  if (mobile.matches || reducedMotion.matches) return;
  const phoneBody = callScreen.querySelector('.phonebody');
  const {shake, pause, angle, swings} = game.call.ring;
  // CSS の登場アニメーション（transform）とぶつからないよう、rotate で揺らす。まっすぐな向きから始めて、まっすぐに戻す。
  const tilts = Array.from({length: swings}, (_, swing) => swing % 2 ? angle : -angle);
  const frames = [0, ...tilts, 0].map(tilt => ({rotate: tilt + 'deg'}));
  ringTimer = setInterval(() => phoneBody.animate(frames, {duration: shake}), shake + pause);
}
function stopRinging() {
  clearInterval(ringTimer);
}

// ---- クリア画面と隠しの後日談 ----
// どちらも下へスクロールして読む1枚のページ。先頭から読み始める。
function showStoryPage(scene, html) {
  showScene(scene, html);
  callScreen.scrollTop = 0;
  callScreen.querySelector('.restart-button').onclick = restartGame;
  callScreen.querySelector('.ending').focus({preventScroll: true});
}
// クリア画面。ここで一旦ゲームはおしまいで、Switch 2版の案内につなぐ。
function showEnding() {
  showProgress(stageIndex('ending'));
  playMusic('endingMusic');
  showStoryPage('ending', endingPage());
}
// クリア画面でタスケーテを使ったとき（spell-cast.js）。暗転して隠しの後日談を出す。
// 魔法を続けて使っても一度だけ進むよう、クリア画面を出しているときだけ受け付ける。
function showAfterStory() {
  if (call.dataset.scene !== 'ending') return;
  showProgress(stageIndex('epilogue'));
  stopMusic();
  blackout(() => showStoryPage('after-story', afterStoryPage()));
}
