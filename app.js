const $ = selector => document.querySelector(selector);
const page = $('#page');
const viewport = $('#viewport');
const mobile = matchMedia('(max-width:760px), (pointer:coarse) and (max-height:540px)');
const state = {
  phase: 'home', answers: [], history: [], attempts: 0, wrong: [],
  front: 'browser', unread: 0, reviewingHome: false, examScroll: 0
};
const icon = name => `<i aria-hidden="true" data-icon="${name}"></i>`;
const mast = `<div class="mast"><div class="brand">${icon('house')}マドリカ不動産</div><small>MADORICA REAL ESTATE</small></div>`;

function homepage() {
  return mast + `<div class="home">
    <section class="hero">
      <div><span class="micro">ABOUT US</span><h1>オバケのいない<br>お部屋探し。</h1>
      <p>物件探しからオバケ退治まで。<br>魔法のある暮らしをお手伝いします。</p></div>
      <canvas class="illustration" role="img" aria-label="ピンクの瓦屋根のマドリカ不動産"></canvas>
    </section>
    <section class="guide">
      <div class="guide-title">${icon('paper')}会社案内</div>
      <div class="guide-body">
        <p>マドリカ不動産は、オバケの出るこの町で、安心して暮らせる物件をご紹介しています。物件の調査、間取り図の作成、魔法によるオバケ退治まで、すべて私たちにお任せください。</p>
        <h2>企業理念</h2>
        <p>企業とは、従業員個人の生活および人生そのもの。社員一人ひとりが経営方針と事業の執行に責任を負います。</p>
      </div>
    </section>
    <section class="recruit"><div><small class="micro">RECRUIT</small><h2>採用情報</h2>
      <p>物件担当者を募集中です。選択式のWeb試験（全5問）と実技試験（全3問）で選考します。制限時間はありません。</p></div>
      <button class="primary" data-action="start">${state.reviewingHome ? '試験に戻る' : 'Web試験を受ける'}　→</button>
    </section>
  </div>`;
}

function magicText(text) {
  return `<span class="magic">${text}</span>`;
}

function writtenExam() {
  const questions = game.questions.map(([prompt, options], index) => {
    const choices = options.map((text, i) => `<label class="option">
      <input type="radio" required name="q${index}" data-question="${index}" value="${i+1}" ${state.answers[index] === i+1 ? 'checked' : ''}>
      <b>${i+1}</b> ${text}</label>`).join('');
    return `<fieldset class="question"><legend>問 ${index+1}</legend>
      ${prompt ? `<p>${prompt}</p>` : magicText(game.magic.written)}
      ${choices}
    </fieldset>`;
  }).join('');
  return mast + `<div class="inner"><small class="micro">RECRUITMENT EXAM</small>
    <h2>Web採用試験</h2><p class="muted">各問につき1つ選んでください。　<span id="progress"></span></p>
    <form id="examform">${questions}<button class="primary">回答を送信する　→</button></form></div>`;
}

function result(label, heading, text, next) {
  return mast + `<section class="result"><small class="micro">${label}</small>
    <h2>${heading}</h2><p>${text}</p>${next || ''}</section>`;
}
function render() {
  finalPuzzle.unmount();
  const phase = state.reviewingHome ? 'home' : state.phase;
  $('#back').disabled = phase !== 'written';
  $('#forward').disabled = !state.reviewingHome;
  $('#url').textContent = 'https://www.madorica.local/' + (phase === 'home' ? '' : 'recruit/' + phase);
  viewport.scrollTop = 0;
  switch (phase) {
    case 'home': page.innerHTML = homepage(); break;
    case 'written': page.innerHTML = writtenExam(); progress(); viewport.scrollTop = state.examScroll; break;
    case 'failed':
      page.innerHTML = result('WEB EXAM', '不合格',
        state.attempts === 1 ? '残念ながら、今回は採用基準に達しませんでした。' :
          'もう一度、' + state.wrong.map(n => '問' + n).join('・') + 'をご確認ください。',
        '<button class="primary" data-action="retry">もう一度受験する　→</button>');
      break;
    case 'practical':
      finalPuzzle.mount(page, passed => {
        state.phase = passed ? 'hired' : 'retry';
        render();
        if (passed) setTimeout(startCall, game.timing.hired);
      });
      break;
    case 'retry':
      page.innerHTML = result('PRACTICAL EXAM', '実技試験　不合格', '今回の試験は終了しました。Web試験の合格は有効です。',
        '<button class="primary" data-action="practice">実技の第1問から再挑戦　→</button>');
      break;
    case 'hired':
      page.innerHTML = result('WELCOME', '見事採用です。', 'これから社長からご連絡があります。');
      break;
  }
  page.querySelectorAll('[data-icon]').forEach(drawIcon);
  page.querySelectorAll('.illustration').forEach(drawOffice);
}

function progress() {
  $('#progress').textContent = '回答済み ' + state.answers.filter(Boolean).length + ' / ' + game.questions.length;
}
function startExam() {
  state.phase = 'written';
  state.reviewingHome = false;
  render();
}
$('#back').onclick = () => {
  state.examScroll = viewport.scrollTop;
  state.reviewingHome = true;
  render();
};
$('#forward').onclick = startExam;
page.addEventListener('change', event => {
  const index = Number(event.target.dataset.question);
  if (!Number.isInteger(index)) return;
  state.answers[index] = Number(event.target.value);
  if (index === game.questions.length - 1) state.history.push(state.answers[index]);
  progress();
});
page.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  switch (button.dataset.action) {
    case 'start': startExam(); break;
    case 'retry':
      state.answers = [];
      state.history = [];
      state.examScroll = 0;
      startExam();
      break;
    case 'practice':
      state.phase = 'practical';
      render();
      break;
  }
});
page.addEventListener('submit', event => {
  if (event.target.id !== 'examform') return;
  event.preventDefault();
  state.wrong = gradeWritten(state.answers, state.history, state.attempts === 0);
  state.attempts++;
  state.phase = state.wrong.length ? 'failed' : 'practical';
  render();
  if (state.attempts === 1) unlockChat();
});

// ウィンドウの切り替えではブラウザやチャットを描き直さず、入力と配置を保つ。
function bringForward(id) {
  state.front = id;
  const chatActive = id === 'chat';
  $('#browser').classList.toggle('front', !chatActive);
  $('#chat').classList.toggle('front', chatActive);
  $('#chat').hidden = !state.attempts || (mobile.matches && !chatActive);
  $('#browser').inert = mobile.matches && chatActive;
  $('#close-chat').hidden = !chatActive;
  $('#open-chat').setAttribute('aria-expanded', String(chatActive));
  if (chatActive) {
    if (state.unread) scrollMessages();
    state.unread = 0;
    showUnread();
  } else if ($('#chat').contains(document.activeElement)) {
    document.activeElement.blur();
  }
}
for (const frame of document.querySelectorAll('.window')) {
  for (const event of ['pointerdown', 'focusin']) {
    frame.addEventListener(event, () => {
      if (frame.id !== state.front) bringForward(frame.id);
    });
  }
}
document.querySelectorAll('[data-front]').forEach(button => {
  button.onclick = () => bringForward(button.dataset.front);
});
$('#open-chat').onclick = () => bringForward('chat');
$('#close-chat').onclick = () => bringForward('browser');
mobile.addEventListener('change', () => bringForward(state.front));

function showUnread() {
  document.querySelectorAll('.unread').forEach(el => { el.textContent = state.unread || ''; });
}
function scrollMessages() {
  const log = $('.messages');
  log.scrollTop = log.scrollHeight;
}
function appendMessage([sender, text]) {
  const entry = document.createElement('div');
  entry.className = sender === 'あなた' ? 'msg mine' : 'msg';
  const name = document.createElement('b');
  name.textContent = sender;
  const body = document.createElement('p');
  body.textContent = text;
  entry.append(name, body);
  $('.messages').append(entry);
  if (state.front !== 'chat') {
    state.unread++;
    showUnread();
  }
  scrollMessages();
}
function playChime() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  const audio = new AudioEngine();
  const {notes, interval, volume, duration} = game.chime;
  notes.forEach((frequency, i) => {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + i * interval;
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    tone.connect(gain).connect(audio.destination);
    if (i === notes.length - 1) tone.onended = () => audio.close();
    tone.start(start);
    tone.stop(start + duration);
  });
}
function unlockChat() {
  $('[data-front="chat"]').hidden = $('#open-chat').hidden = false;
  bringForward(mobile.matches ? 'browser' : 'chat');
  greeting.forEach((line, i) => setTimeout(() => appendMessage(line), i * game.timing.conversation));
  playChime();
}
$('#chatform').onsubmit = event => {
  event.preventDefault();
  const input = $('#chatinput');
  const message = input.value.trim();
  if (!message) return;
  appendMessage(['あなた', message]);
  input.value = '';
  input.focus();
  chatReplies(message).forEach((line, i) => setTimeout(() => appendMessage(line), (i+1) * game.timing.reply));
};

// 社長の電話は字幕だけで進行する。
const call = $('#call');
call.oncancel = event => event.preventDefault();
function blackout(next) {
  call.innerHTML = '';
  setTimeout(next, game.timing.blackout);
}
function phone(status, text, answers, next) {
  call.innerHTML = `<section class="phonebody">
    <small class="micro">${status}</small><div class="avatar">${icon('house')}</div>
    <h2>マドリカ社長</h2><p>${text}</p>
    <div class="responses">${answers.map(answer => `<button>${answer}</button>`).join('')}</div>
  </section>`;
  drawIcon(call.querySelector('[data-icon]'));
  call.querySelectorAll('button').forEach(button => { button.onclick = next; });
}
function startCall() {
  call.showModal();
  blackout(() => phone('着信中', 'マドリカ不動産', ['応答する'], () => ask(0)));
}
function ask(index) {
  if (index < game.callQuestions.length) {
    phone('通話中', game.callQuestions[index], game.callChoices, () => ask(index + 1));
    return;
  }
  phone('通話中', 'あなたは合格ですよ、待ってますね。', []);
  setTimeout(() => blackout(() => {
    call.innerHTML = '<p class="months">あれから数ヶ月が経った…</p>';
    setTimeout(ending, game.timing.months);
  }), game.timing.goodbye);
}
function ending() {
  call.innerHTML = `<section class="ending">
    <small class="micro">MADORICA REAL ESTATE</small>
    <canvas class="illustration" role="img" aria-label="マドリカ不動産の店舗"></canvas>
    <p>今日も、退勤したはずの私が<br>会社の玄関に立っている。</p>
    <h1>マドリカ不動産の出口</h1>
    <p>続きはニンテンドーeショップで<br>『マドリカ不動産の出口』を検索</p>
    <a class="primary" href="${game.storeUrl}" target="_blank" rel="noopener noreferrer">任天堂公式ストアで探す　↗</a>
    <button class="restart">最初から遊ぶ</button>
  </section>`;
  drawOffice(call.querySelector('canvas'));
  call.querySelector('button').onclick = () => location.reload();
}

function clock() {
  $('#clock').textContent = new Date().toLocaleTimeString('ja-JP', {hour:'2-digit', minute:'2-digit'});
}
clock();
setInterval(clock, 10000);
document.querySelectorAll('[data-icon]').forEach(drawIcon);
render();
