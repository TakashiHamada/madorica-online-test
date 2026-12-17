const $ = selector => document.querySelector(selector);
const page = $('#page');
const viewport = $('#viewport');
const mobile = matchMedia('(max-width:760px), (pointer:coarse) and (max-height:540px)');
const state = {
  phase: 'home', answers: [], history: [], attempts: 0, wrong: [],
  front: 'browser', unread: 0, reviewingHome: false, examScroll: 0, tab: 'madorica'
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

// 友達が送るリンクの先。マドリカ不動産とは別のサイトとして描く。
function jobsitePage() {
  const site = game.jobsite;
  return `<div class="jobsite">
    <header class="js-mast"><div class="js-brand">${icon('hat')}${site.name}</div><small>${site.tagline}</small></header>
    <div class="js-body">
      <section class="js-company">
        <small class="micro">COMPANY</small>
        <h1>${site.company}</h1>
        <p>${site.summary}</p>
        <h2>選考の流れ</h2>
        <p class="js-flow">${site.flow.join('　→　')}</p>
      </section>
      <section class="js-voices">
        <h2>先輩たちの体験談</h2>
        ${site.voices.map(([author, text]) => `<article class="voice"><b>${author}</b><p>${text}</p></article>`).join('')}
      </section>
    </div>
  </div>`;
}

function magicText(text) {
  return `<span class="magic">${text}</span>`;
}

function writtenExam() {
  const questions = game.questions.map(([prompt, options], index) => {
    const choices = options.map((text, i) => prompt === null
      ? `<button type="button" class="option spell" data-spell="${i+1}" aria-pressed="${state.answers[index] === i+1}"><b>${i+1}</b> ${text}</button>`
      : `<label class="option">
      <input type="radio" required name="q${index}" data-question="${index}" value="${i+1}" ${state.answers[index] === i+1 ? 'checked' : ''}>
      <b>${i+1}</b> ${text}</label>`).join('');
    return `<fieldset class="question"><legend>問 ${index+1}</legend>
      <p class="prompt${prompt ? '' : ' magic'}">${prompt ?? game.magic.written}</p>
      ${index === 3 ? writtenPlan() : ''}
      ${choices}
    </fieldset>`;
  }).join('');
  return mast + `<div class="inner"><small class="micro">RECRUITMENT EXAM</small>
    <h2>これより、マドリカ不動産適性検査を行います。</h2>
    <p class="muted">あなたの考えに最も近いものを正直に答えてください。</p>
    <span id="progress"></span>
    <form id="examform">${questions}<button class="primary">回答を送信する　→</button></form></div>`;
}

function result(label, heading, text, next) {
  return mast + `<section class="result"><small class="micro">${label}</small>
    <h2>${heading}</h2><p>${text}</p>${next || ''}</section>`;
}
// URL欄と←→は、表示中のタブに合わせる。
function updateAddress() {
  const onMadorica = state.tab === 'madorica';
  const phase = state.reviewingHome ? 'home' : state.phase;
  $('#back').disabled = !onMadorica || phase !== 'written';
  $('#forward').disabled = !onMadorica || !state.reviewingHome;
  $('#url').textContent = onMadorica
    ? 'https://www.madorica.local/' + (phase === 'home' ? '' : 'recruit/' + phase)
    : game.jobsite.url;
}
function render() {
  finalPuzzle.unmount();
  const phase = state.reviewingHome ? 'home' : state.phase;
  updateAddress();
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
  progress();
});
let spellTimer;
page.addEventListener('click', event => {
  const prompt = event.target.closest('.prompt');
  if (prompt) {
    window.getSelection().selectAllChildren(prompt);
    return;
  }
  const zoom = event.target.closest('[data-zoom]');
  if (zoom) return zoomWrittenPlan(zoom);
  const spell = event.target.closest('[data-spell]');
  if (spell) {
    const value = Number(spell.dataset.spell);
    state.history.push(value);
    state.history = state.history.slice(-game.sequence.length);
    const solved = magicSolved(state.history);
    state.answers[game.questions.length - 1] = solved ? value : null;
    for (const option of page.querySelectorAll('.spell')) {
      option.setAttribute('aria-pressed', String(solved && option === spell));
      option.classList.remove('flash');
    }
    clearTimeout(spellTimer);
    if (!solved) {
      spell.classList.add('flash');
      spellTimer = setTimeout(() => spell.classList.remove('flash'), game.flashMs);
    }
    progress();
    return;
  }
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

// タブごとにスクロール領域を分け、切り替えでは隠すだけにする。
// render() で描き直すと、実技の途中の配置や筆記のスクロール位置が失われるため。
const tabViews = { madorica: viewport, jobsite: $('#jobsite-view') };
const tabPages = { jobsite: jobsitePage };
const tabScroll = {};
function showTab(id) {
  if (id === state.tab) return;
  tabScroll[state.tab] = tabViews[state.tab].scrollTop;
  state.tab = id;
  for (const [name, view] of Object.entries(tabViews)) {
    view.hidden = name !== id;
    $('.tab[data-tab="' + name + '"]').setAttribute('aria-selected', String(name === id));
  }
  $('#browser').dataset.activeTab = id;
  tabViews[id].scrollTop = tabScroll[id] || 0;
  updateAddress();
}
// 2つ目のタブが開くまでタブ行は出さない。スマホの実技で縦幅を使うため。
function openTab(id) {
  const view = tabViews[id];
  if (!view.firstElementChild) {
    view.innerHTML = tabPages[id]();
    view.querySelectorAll('[data-icon]').forEach(drawIcon);
    $('.tabs').hidden = false;
  }
  showTab(id);
  bringForward('browser');
}
$('.tab[data-tab="jobsite"] span').textContent = game.jobsite.name;
document.querySelectorAll('.tab').forEach(tab => {
  tab.onclick = () => showTab(tab.dataset.tab);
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
    // スマホでは閉じると非表示になり位置が失われるため、開くたびに最新の発言へ送る。
    if (state.unread || mobile.matches) scrollMessages();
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
// 話し手は呼び名で受け取り、魔法文字の名前で表示する。
function appendMessage([sender, text]) {
  const entry = document.createElement('div');
  const mine = sender === 'あなた';
  entry.className = mine ? 'msg mine' : 'msg';
  const name = document.createElement('b');
  name.textContent = mine ? sender : (game.group.members[sender] ?? sender);
  const body = document.createElement('p');
  if (typeof text === 'string') body.textContent = text;
  else body.append(chatLink(text.opens));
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
// 架空のURLへ実際に移動しないよう、リンクはボタンにしてゲーム内ブラウザのタブで開く。
function chatLink(tab) {
  const link = document.createElement('button');
  link.type = 'button';
  link.className = 'chatlink';
  link.textContent = game[tab].url;
  link.onclick = () => openTab(tab);
  return link;
}
// 台本の最中は自由入力を止め、自由入力への返事が台本に割り込まないようにする。
// 選択肢があるときだけ入力欄と入れ替える。
function setCompose(mode) {
  const form = $('#chatform');
  $('.choices').hidden = mode !== 'choices';
  form.hidden = mode === 'choices';
  for (const control of form.elements) control.disabled = mode !== 'free';
}
function offerChoices(choices, onChoose) {
  $('.choices').replaceChildren(...choices.map(([label, ...replies]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => {
      setCompose('waiting');
      appendMessage(['あなた', label]);
      onChoose(replies);
    };
    return button;
  }));
  setCompose('choices');
  scrollMessages();
}
// 台本を1行ずつ流す。選択肢では答えを待ち、選んだ答えへの返事を挟んで続きを流す。
function playScript(lines, delay) {
  const [line, ...rest] = lines;
  if (!line) {
    setCompose('free');
    return;
  }
  if (line.choices) {
    setTimeout(() => offerChoices(line.choices, replies => playScript([...replies, ...rest], game.timing.reply)), game.timing.reply);
    return;
  }
  setTimeout(() => {
    appendMessage(line);
    playScript(rest, game.timing.conversation);
  }, delay);
}
function unlockChat() {
  $('[data-front="chat"]').hidden = $('#open-chat').hidden = false;
  bringForward(mobile.matches ? 'browser' : 'chat');
  setCompose('waiting');
  playScript(game.opening, 0);
  playChime();
}
$('#group-title').textContent = game.group.title;
$('#group-members').textContent = [...Object.values(game.group.members), 'あなた'].join('・');
$('#chatform').onsubmit = event => {
  event.preventDefault();
  const input = $('#chatinput');
  const message = input.value.trim();
  if (!message) return;
  appendMessage(['あなた', message]);
  input.value = '';
  const replies = chatReplies(message);
  if (replies.some(line => line.choices)) {
    setCompose('waiting');
    playScript(replies, game.timing.reply);
    return;
  }
  input.focus();
  replies.forEach((line, i) => setTimeout(() => appendMessage(line), (i+1) * game.timing.reply));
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
// クリア画面。下に余白を足して必ずスクロールさせ、一番下に着いたら後日談へ進む。
// ストアへの案内は後日談の最後にまとめる。
function ending() {
  call.innerHTML = `<section class="ending" tabindex="-1">
    <div class="ending-card">
      <small class="micro">MADORICA REAL ESTATE</small>
      <canvas class="illustration" role="img" aria-label="マドリカ不動産の店舗"></canvas>
      <p>今日も、退勤したはずの私が<br>会社の玄関に立っている。</p>
      <h1>マドリカ不動産の出口</h1>
      <p>続きはニンテンドーeショップで<br>『マドリカ不動産の出口』を検索</p>
    </div>
    <button class="scroll-cue" aria-label="続きを見る">▼</button>
  </section>
  <div class="ending-tail"></div>`;
  drawOffice(call.querySelector('canvas'));
  call.scrollTop = 0;
  call.querySelector('.ending').focus({preventScroll: true});
  // 端数のスクロール量でも一番下とみなす。
  const atBottom = () => call.scrollTop + call.clientHeight >= call.scrollHeight - 4;
  const reachBottom = () => {
    call.onscroll = null;
    epilogue();
  };
  call.onscroll = () => { if (atBottom()) reachBottom(); };
  call.querySelector('.scroll-cue').onclick = () => {
    if (atBottom()) reachBottom();
    else call.scrollTo({top: call.scrollHeight, behavior: 'smooth'});
  };
}
// 暗転してトイレの個室に移り、同窓会の招待状を前にした心の声を字幕で流す。
function epilogue() {
  const {invitation, lines} = game.epilogue;
  const {epilogueFirstLine, epilogueLine} = game.timing;
  blackout(() => {
    call.innerHTML = `<section class="epilogue">
      <canvas class="toilet" role="img" aria-label="トイレの個室"></canvas>
      <div class="invitation">${icon('mail')}<small class="micro">INVITATION</small><strong>${invitation}</strong></div>
      <p class="subtitle" aria-live="polite"></p>
    </section>`;
    drawToilet(call.querySelector('.toilet'));
    drawIcon(call.querySelector('[data-icon]'));
    const subtitle = call.querySelector('.subtitle');
    lines.forEach((line, i) => setTimeout(() => {
      const words = document.createElement('span');
      words.textContent = line;
      subtitle.replaceChildren(words);
    }, epilogueFirstLine + i * epilogueLine));
    setTimeout(narrate, epilogueFirstLine + lines.length * epilogueLine);
  });
}
// ナレーションの後、同じタブでストアのページを開く。
// 時間がたった後の window.open はポップアップとして止められるため。
function narrate() {
  const {narration} = game.epilogue;
  blackout(() => {
    call.innerHTML = '<section class="narration"></section>';
    const box = call.querySelector('.narration');
    narration.forEach((text, i) => setTimeout(() => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      box.append(paragraph);
    }, i * game.timing.narration));
    setTimeout(() => location.assign(game.storeUrl), (narration.length - 1) * game.timing.narration + game.timing.toStore);
  });
}

function clock() {
  $('#clock').textContent = new Date().toLocaleTimeString('ja-JP', {hour:'2-digit', minute:'2-digit'});
}
clock();
setInterval(clock, 10000);
document.querySelectorAll('[data-icon]').forEach(drawIcon);
render();
