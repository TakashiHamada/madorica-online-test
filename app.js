const $ = selector => document.querySelector(selector);
const page = $('#page');
const viewport = $('#viewport');
const mobile = matchMedia('(max-width:760px), (pointer:coarse) and (max-height:540px)');
const state = {
  phase: 'home', answers: [], history: [], attempts: 0, wrong: [],
  front: 'browser', unread: 0, reviewingHome: false, examScroll: 0, tab: 'madorica', practicalStep: 0,
  jobsiteShared: false  // 同期から魔法就職のURLを教わったか
};
const icon = name => `<i aria-hidden="true" data-icon="${name}"></i>`;
// サイトのヘッダー。data-assemble は画面移動のときの段階描画の段（page-assemble.css）。
const mast = `<header class="site-header" data-assemble="header"><span class="site-brand">マドリカ不動産</span><small>MADORICA REAL ESTATE</small></header>`;

function homepage() {
  return mast + `<div class="home">
    <section class="hero" data-assemble>
      <div><small class="micro">ABOUT US</small><h1>オバケのいない<br>お部屋探し。</h1>
      <p>物件探しからオバケ退治まで。<br>魔法のある暮らしをお手伝いします。</p></div>
      <canvas class="illustration" role="img" aria-label="ピンクの瓦屋根のマドリカ不動産"></canvas>
    </section>
    <section class="guide" data-assemble="late">
      <h2 class="section-title">会社案内</h2>
      <p>マドリカ不動産は、オバケの出るこの町で、安心して暮らせる物件をご紹介しています。物件の調査、間取り図の作成、魔法によるオバケ退治まで、すべて私たちにお任せください。</p>
      <h3>企業理念</h3>
      <p>企業とは、従業員個人の生活および人生そのもの。社員一人ひとりが経営方針と事業の執行に責任を負います。</p>
    </section>
    <section class="recruit" data-assemble="late"><h2 class="section-title">採用情報</h2>
      <p>物件担当者を募集中です。選択式のWeb試験（全5問）と実技試験（全3問）で選考します。制限時間はありません。</p>
      <button class="primary" data-action="start">${state.reviewingHome ? '試験に戻る' : 'Web試験を受ける'}　→</button>
    </section>
  </div>`;
}

function magicText(text) {
  return `<span class="magic">${text}</span>`;
}

function writtenExam() {
  const questions = game.questions.map(([prompt, options], index) => {
    const isMagic = prompt === null;
    const choices = options.map((text, i) => `<label class="option">
      <input type="radio" ${isMagic ? 'data-spell' : 'required'} name="q${index}" data-question="${index}" value="${i+1}" ${state.answers[index] === i+1 ? 'checked' : ''}>
      <b>${i+1}</b> ${text}</label>`).join('');
    return `<fieldset class="question" data-assemble="late"><legend>問 ${index+1}</legend>
      <p class="prompt${prompt ? '' : ' magic'}">${prompt ?? game.magic.written}</p>
      ${isMagic ? writtenPlan() : ''}
      ${choices}
    </fieldset>`;
  }).join('');
  return mast + `<div class="inner"><div data-assemble><small class="micro">RECRUITMENT EXAM</small>
    <h2 class="section-title">これより、マドリカ不動産適性検査を行います。</h2>
    <p class="muted">あなたの考えに最も近いものを正直に答えてください。</p>
    <span class="exam-progress" id="progress"></span></div>
    <form id="examform">${questions}<button class="primary" data-assemble="late">回答を送信する　→</button></form></div>`;
}

function result(label, heading, text, next) {
  return mast + `<section class="result" data-assemble><small class="micro">${label}</small>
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
// 昔のブラウザー風の段階描画（page-assemble.css）を、そのタブの次の描き直しで再生するかどうか。
// 画面移動のときだけ再生し、タブの切り替えや魔法を覚えたときの描き直しでは止める。
// 採用が決まった画面だけは、物語の山場として長い演出にする。
// 組み上げが終わったら off に戻す。on のままだと、:focus-within で止めた区画からフォーカスが外れたときに
// 演出が最初から再生し直され、回答した問がちらつく。
function setPageEnter(view, enter, dramatic = false) {
  view.dataset.pageEnter = enter ? 'on' : 'off';
  view.dataset.pageRender = dramatic ? 'dramatic' : 'normal';
  if (!enter) return;
  const token = view.pageEnterToken = (view.pageEnterToken || 0) + 1;
  // 描き込み（innerHTML）の後のフレームで、その時点の組み上げを集めて完了を待つ。
  // 途中で止められた演出も待てるよう allSettled にし、新しい画面移動が始まっていたら何もしない。
  requestAnimationFrame(() => {
    const builds = view.getAnimations({subtree: true}).filter(animation => animation.animationName === 'page-assemble');
    Promise.allSettled(builds.map(animation => animation.finished)).then(() => {
      if (view.pageEnterToken === token) view.dataset.pageEnter = 'off';
    });
  });
}
function render() {
  finalPuzzle.unmount();
  const phase = state.reviewingHome ? 'home' : state.phase;
  setPageEnter(viewport, true, phase === 'hired');
  updateAddress();
  showProgress(currentProgress());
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
      }, state.practicalStep, step => {
        // 次の問へ進むときも画面移動として組み上げる（タブを切り替えた後でも再生されるように入れ直す）。
        setPageEnter(viewport, true);
        state.practicalStep = step;
        showProgress(currentProgress());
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
page.addEventListener('click', event => {
  const prompt = event.target.closest('.prompt');
  if (prompt) {
    window.getSelection().selectAllChildren(prompt);
    return;
  }
  // 同じ番号を続けて押しても change は発生しないため、問５の順番はクリックごとに記録する。
  if (event.target.matches('input[data-spell]')) {
    state.history.push(Number(event.target.value));
    state.history = state.history.slice(-game.sequence.length);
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
      state.practicalStep = 0;
      render();
      break;
  }
});
page.addEventListener('submit', event => {
  if (event.target.id !== 'examform') return;
  event.preventDefault();
  state.wrong = gradeWritten(state.answers, state.history);
  state.attempts++;
  state.phase = state.wrong.length ? 'failed' : 'practical';
  render();
  if (state.attempts === 1) unlockChat();
});

// タブごとにスクロール領域を分け、切り替えでは隠すだけにする。
// render() で描き直すと、実技の途中の配置や筆記のスクロール位置が失われるため。
const tabViews = { madorica: viewport, jobsite: $('#jobsite-view') };
// enter は初めて開くときだけ true。魔法を覚えて描き直すときは段階描画をしない。
function renderJobsite(enter = false) {
  const view = tabViews.jobsite;
  const scroll = view.scrollTop;
  setPageEnter(view, enter);
  view.innerHTML = jobsitePage();
  view.querySelectorAll('[data-icon]').forEach(drawIcon);
  view.scrollTop = scroll;
}
const tabScroll = {};
function showTab(id) {
  if (id === state.tab) return;
  tabScroll[state.tab] = tabViews[state.tab].scrollTop;
  state.tab = id;
  // 非表示から戻すとアニメーションが最初から再生されるため、先に止めておく。
  setPageEnter(tabViews[id], false);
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
  const firstOpen = !view.firstElementChild;
  if (firstOpen) $('.tabs').hidden = false;
  showTab(id);
  // 初めて開くときは、表示してから描くことで段階描画を再生する。
  if (firstOpen) renderJobsite(true);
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
const spellDialog = $('#spell-effect');
$('#dismiss-spell').onclick = () => spellDialog.close();
$('#visit-jobsite').onclick = () => {
  spellDialog.close();
  openTab('jobsite');
};

function showSpellEffect(id) {
  const onJobsite = id === 'unlock';
  if (onJobsite && tabViews.jobsite.firstElementChild) renderJobsite();
  if (id === 'expand') finalPuzzle.updateAction();  // 右下の欄もズーム率に替わる
  if (id === 'rescue' && $('.rescue-action')) showRescueAction();

  const emblem = spellDialog.querySelector('.spell-seal i');
  emblem.dataset.icon = id;
  drawIcon(emblem);
  $('#spell-title').textContent = game.spells[id];
  $('#spell-description').textContent = game.spellEffects[id];
  $('#visit-jobsite').hidden = !onJobsite;
  spellDialog.showModal();
  playChime(game.spellChime);
}

// 同期の発言に含まれる魔法だけをボタンにする。自分で名前を入力しても習得できない。
function learnSpell(id, entry) {
  if (learnedSpells.has(id)) return;
  learnedSpells.add(id);
  for (const button of document.querySelectorAll('[data-learn="' + id + '"]')) button.disabled = true;
  const notice = document.createElement('div');
  notice.className = 'learned';
  notice.textContent = game.spells[id] + 'が使えるようになりました';
  entry.append(notice);
  notice.scrollIntoView({block:'nearest'});
  // 筆記の進行度は、口コミの鍵を開けるカギアケールで進む。
  updateWrittenProgress();
  showSpellEffect(id);
}
function friendText(body, text, entry) {
  const id = messageSpell(text);
  if (!id) {
    body.textContent = text;
    return;
  }
  const name = game.spells[id];
  const [before, after] = text.split(name);
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.learn = id;
  button.setAttribute('aria-label', name + 'を覚える');
  button.textContent = name;
  button.disabled = learnedSpells.has(id);
  button.onclick = () => learnSpell(id, entry);
  body.append(before, button, after);
}
// 話し手は呼び名で受け取り、魔法文字の名前で表示する。
// quiet は途中開始で会話を一度に並べるとき用。音と未読数を出さない。
function appendMessage([sender, text], quiet = false) {
  const entry = document.createElement('div');
  const mine = sender === 'あなた';
  entry.className = mine ? 'msg mine' : 'msg';
  const face = game.group.faces[sender];
  if (face) {
    // 顔は飾り。読み上げは名前で足りるので alt は空にする。
    const photo = document.createElement('img');
    photo.className = 'face';
    photo.src = face;
    photo.alt = '';
    photo.width = photo.height = 96;
    entry.classList.add('with-face');
    entry.append(photo);
  }
  const name = document.createElement('b');
  name.textContent = mine ? sender : (game.group.members[sender] ?? sender);
  const body = document.createElement('p');
  if (mine) body.textContent = text;
  else if (typeof text === 'string') friendText(body, text, entry);
  else {
    body.append(chatLink(text.opens));
    // 筆記の進行度は、魔法就職のURLを教わった時点でも進む。
    if (text.opens === 'jobsite') {
      state.jobsiteShared = true;
      updateWrittenProgress();
    }
  }
  entry.append(name, body);
  $('.messages').append(entry);
  if (quiet) return;
  if (mine) playChime(game.sendChime);
  else playMessagePop();
  if (state.front !== 'chat') {
    state.unread++;
    showUnread();
  }
  scrollMessages();
}
// 後日談の「同期に相談する」。まだ覚えていない魔法の名前を同期が出す。
function consultFriends(id) {
  bringForward('chat');
  if (learnedSpells.has(id)) return;
  game.consultReplies[id].forEach((line, i) => afterMessageDelay(() => appendMessage(line), (i + 1) * game.timing.reply));
}
// 初回の回答送信時に音声を有効にし、以後は同じ再生環境を使う。
let audio;
let quietUntil = 0;
function enableAudio() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  audio ??= new AudioEngine();
  if (audio.state === 'suspended') audio.resume();
}

function playMessagePop() {
  const {volume, fromHz, toHz, attack, rise, duration} = game.messagePop;
  if (!audio || !volume || audio.currentTime < quietUntil) return;
  const start = audio.currentTime;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.frequency.setValueAtTime(fromHz, start);
  tone.frequency.exponentialRampToValueAtTime(toHz, start + rise);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  tone.connect(gain).connect(audio.destination);
  tone.start(start);
  tone.stop(start + duration);
  quietUntil = start + duration;
}

function playChime(sound) {
  enableAudio();
  if (!audio) return;
  const {notes, interval, volume, duration} = sound;
  quietUntil = Math.max(quietUntil, audio.currentTime + (notes.length - 1) * interval + duration);
  notes.forEach((frequency, i) => {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + i * interval;
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    tone.connect(gain).connect(audio.destination);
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
// 習得演出を読んでいる間に、背後で次の台詞や選択肢が流れないようにする。
function afterMessageDelay(callback, delay) {
  setTimeout(() => {
    if (spellDialog.open) spellDialog.addEventListener('close', callback, {once:true});
    else callback();
  }, delay);
}
// 台本を1行ずつ流す。選択肢では答えを待ち、選んだ答えへの返事を挟んで続きを流す。
function playScript(lines, delay) {
  const [line, ...rest] = lines;
  if (!line) {
    setCompose('free');
    return;
  }
  if (line.choices) {
    afterMessageDelay(() => offerChoices(line.choices, replies => playScript([...replies, ...rest], game.timing.reply)), game.timing.reply);
    return;
  }
  afterMessageDelay(() => {
    appendMessage(line);
    playScript(rest, game.timing.conversation);
  }, delay);
}
function unlockChat() {
  $('[data-front="chat"]').hidden = $('#open-chat').hidden = false;
  bringForward(mobile.matches ? 'browser' : 'chat');
  setCompose('waiting');
  enableAudio();
  playScript(game.opening, 0);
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
  replies.forEach((line, i) => afterMessageDelay(() => appendMessage(line), (i+1) * game.timing.reply));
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
  // 通話中はOSバーも #call の中にあるため、応答ボタンだけを対象にする。
  call.querySelectorAll('.responses button').forEach(button => { button.onclick = next; });
}
function startCall() {
  openCall();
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
  showProgress(stageIndex('ending'));
  call.innerHTML = `<section class="ending" tabindex="-1">
    <div class="ending-card">
      <small class="micro">MADORICA REAL ESTATE</small>
      <canvas class="illustration" role="img" aria-label="マドリカ不動産の店舗"></canvas>
      <p>今日も、退勤したはずの私が<br>会社の玄関に立っている。</p>
      <h1>マドリカ不動産の出口</h1>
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
  showProgress(stageIndex('epilogue'));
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
    setTimeout(() => {
      const action = document.createElement('div');
      action.className = 'rescue-action';
      box.append(action);
      showRescueAction();
    }, (narration.length - 1) * game.timing.narration + game.timing.rescueChoice);
  });
}

function showRescueAction() {
  const action = $('.rescue-action');
  if (learnedSpells.has('rescue')) {
    action.innerHTML = castButton('rescue');
    action.querySelector('button').onclick = () => location.assign(game.storeUrl);
    return;
  }
  // 通話ダイアログの外にあるメッセージを使えるよう、後日談を一時的に閉じる。
  action.innerHTML = '<button class="plain">同期に相談する</button>';
  action.querySelector('button').onclick = () => {
    call.close();
    showTab('madorica');
    setPageEnter(viewport, true);
    page.innerHTML = result('MESSAGES', '同期の力を借りよう', 'メッセージで同期に相談してみましょう。',
      '<button class="primary">後日談に戻る</button>');
    page.querySelector('button').onclick = openCall;
    consultFriends('rescue');
  };
}

// OSバーの進行度。番号は content.js の progress.stages の並び順。
const osbar = $('#osbar');
const progressStages = game.progress.stages;
const progressStart = $('#progress-start');
const stageIndex = id => progressStages.findIndex(stage => stage.id === id);
const currentProgress = () => progressIndex(state.reviewingHome ? 'home' : state.phase,
  { practicalStep: state.practicalStep, attempts: state.attempts, learned: learnedSpells, jobsiteShared: state.jobsiteShared });
function updateWrittenProgress() {
  if (!state.reviewingHome && (state.phase === 'written' || state.phase === 'failed')) showProgress(currentProgress());
}
function showProgress(index) {
  if (index < 0) return;
  const number = $('#progress-number');
  number.innerHTML = `${index + 1}<span> / </span>${progressStages.length}`;
  number.setAttribute('aria-label', `進行度 全${progressStages.length}中${index + 1}`);
  progressStart.value = index;
  hintWindow.show(index);
}
// 通話・クリア画面・後日談はモーダルの #call が画面を覆うため、開いている間はOSバーを #call の中に置く。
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

// デバッグ用の途中開始。?debug（または progress.debug）でメニューを出し、?start=番号 で読み込み直して始める。
// その場で切り替えると、会話や通話のタイマーが新しい場面に割り込むため、必ず読み込み直す。
const urlParams = new URLSearchParams(location.search);
const debugMode = game.progress.debug || urlParams.has('debug');
if (debugMode) {
  progressStart.replaceChildren(...progressStages.map((stage, i) => new Option((i + 1) + '. ' + stage.label, i)));
  $('#progress-debug').hidden = false;
  $('#progress-debug').onsubmit = event => {
    event.preventDefault();
    urlParams.set('start', Number(progressStart.value) + 1);
    location.search = urlParams.toString();
  };
}
function requestedStart() {
  const number = Number(urlParams.get('start'));
  return debugMode && Number.isInteger(number) && number >= 1 && number <= progressStages.length ? number - 1 : 0;
}
// 筆記の初回送信より後の場面では、初回の会話を最初の選択肢で済ませた状態でメッセージを開く。
// withJobsite のときは、魔法就職のURLを案内した会話も済ませておく。
function restoreChat(withJobsite) {
  $('[data-front="chat"]').hidden = $('#open-chat').hidden = false;
  for (const line of game.opening) {
    if (!line.choices) {
      appendMessage(line, true);
      continue;
    }
    const [label, ...replies] = line.choices[0];
    appendMessage(['あなた', label], true);
    replies.forEach(reply => appendMessage(reply, true));
  }
  if (withJobsite) {
    jobsiteIntroduced = true;
    game.jobsiteIntro.forEach(line => appendMessage(line, true));
  }
  setCompose('free');
  bringForward('browser');
}
function startAt(index) {
  const stage = progressStages[index];
  if (index <= 0) return render();
  (stage.spells ?? []).forEach(id => learnedSpells.add(id));
  if (index > stageIndex('written')) {
    state.attempts = 1;
    restoreChat(index >= stageIndex('jobsite1'));
  }
  // 筆記の途中の段階は、不合格画面ではなく回答前の筆記から始める。
  if (index >= stageIndex('practical1')) {
    state.answers = game.questions.map(([, , correct]) => correct ?? game.sequence.at(-1));
    state.history = [...game.sequence];
  }
  if (index < stageIndex('practical1')) state.phase = 'written';
  else if (stage.id.startsWith('practical')) {
    state.phase = 'practical';
    state.practicalStep = index - stageIndex('practical1');
  } else state.phase = 'hired';
  render();
  if (stage.id === 'hired') setTimeout(startCall, game.timing.hired);
  if (stage.id === 'ending') {
    openCall();
    ending();
  }
  if (stage.id === 'epilogue') {
    openCall();
    epilogue();
  }
}

document.querySelectorAll('[data-icon]').forEach(drawIcon);
startAt(requestedStart());
