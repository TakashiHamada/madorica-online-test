const $ = selector => document.querySelector(selector);
const viewport = $('#viewport');
// マドリカ不動産のサイトのタブごとのページ。3つとも #viewport の中にあり、表示中のタブのものだけを出す。
const pages = { madorica: $('#home-page'), written: $('#written-page'), practical: $('#practical-page') };
const mobile = matchMedia('(max-width:760px), (pointer:coarse) and (max-height:540px)');
const state = {
  phase: 'home', answers: [], history: [], attempts: 0, wrong: [],
  front: 'browser', unread: 0, tab: 'madorica', practicalStep: 0,
  jobsiteShared: false,  // 同期から魔法就職のURLを教わったか
  writtenReview: false   // 合格後のWeb試験タブで、合格ページの代わりに問題の見直しを出しているか
};
const icon = name => `<i aria-hidden="true" data-icon="${name}"></i>`;
// サイトのヘッダー。data-assemble は画面移動のときの段階描画の段（page-assemble.css）。
const mast = `<header class="site-header" data-assemble="header"><span class="site-brand">マドリカ不動産</span><small>MADORICA REAL ESTATE</small></header>`;

function magicText(text) {
  return `<span class="magic">${text}</span>`;
}

// review は合格後の見直し。回答は変えられないが、問題文は押して選び、同期に送れる。
function writtenExam(review = false) {
  const questions = game.questions.map(([prompt, options], index) => {
    const isMagic = prompt === null;
    const choices = options.map((text, i) => `<label class="option">
      <input type="radio" ${isMagic ? 'data-spell' : 'required'} name="q${index}" data-question="${index}" value="${i+1}" ${state.answers[index] === i+1 ? 'checked' : ''}>
      <b>${i+1}</b> ${text}</label>`).join('');
    return `<fieldset class="question" data-assemble="late"${review ? ' disabled' : ''}><legend>問 ${index+1}</legend>
      <p class="prompt${prompt ? '' : ' magic'}">${prompt ?? game.magic.written}</p>
      ${isMagic ? writtenPlan() : ''}
      ${choices}
    </fieldset>`;
  }).join('');
  if (review) {
    return mast + `<div class="inner"><div data-assemble><small class="micro">REVIEW</small>
      <h2 class="section-title">Web試験の見直し</h2>
      <p class="muted">合格済みの試験です。回答は変更できません。問題文を押すと全体が選ばれるので、コピーしてメッセージで同期に送れます。</p>
      <span class="exam-progress">合格済み</span></div>
      ${questions}
      <div class="result-actions" data-assemble="late">${practicalButton()}<button type="button" class="plain" data-action="passed-page">合格ページに戻る</button></div></div>`;
  }
  return mast + `<div class="inner"><div data-assemble><small class="micro">RECRUITMENT EXAM</small>
    <h2 class="section-title">これより、マドリカ不動産適性検査を行います。</h2>
    <p class="muted">あなたの考えに最も近いものを正直に答えてください。</p>
    <span class="exam-progress" id="progress"></span></div>
    <form id="examform">${questions}<button class="primary" data-assemble="late">回答を送信する　→</button></form></div>`;
}
// 実技試験のタブがまだなければ「進む」、もう開いていれば「戻る」。どちらも実技試験のタブを出す。
function practicalButton() {
  const label = isTabOpen('practical') ? '実技試験に戻る' : '実技試験に進む';
  return `<button type="button" class="primary" data-action="practical">${label}　→</button>`;
}
// Web試験に合格した直後の中間ページ。実技試験へ進むほか、問題を見直して同期に送れる（タスケールの取り逃しの救済）。
function passedPage() {
  return result('WEB EXAM', 'おめでとうございます。', 'Web試験合格です。次は実技試験に進みます。',
    `<div class="result-actions">${practicalButton()}<button type="button" class="plain" data-action="review">問題を見直す</button></div>
    <p class="muted">「問題を見直す」では、Web試験の問題と自分の回答をいつでも確かめられます。</p>`);
}

function result(label, heading, text, next) {
  return mast + `<section class="result" data-assemble><small class="micro">${label}</small>
    <h2>${heading}</h2><p>${text}</p>${next || ''}</section>`;
}
// URL欄は表示中のタブに合わせる。サイトの各ページは描くときに data-path を付ける。
// アドレスバーの錠前は、魔法就職のタブを表示していて、まだカギアケールで鍵を開けていない間だけ出す。
// 鍵を開けると錠前は爆発して消え（spell-cast.js）、それきり出ない。ほかのページにはもともと鍵がかかっていない。
function updateAddress() {
  const path = pages[state.tab]?.dataset.path;
  $('#url').textContent = state.tab === 'jobsite' ? game.jobsite.url
    : 'https://www.madorica.local/' + (path ? 'recruit/' + path : '');
  $('.address').classList.toggle('has-lock', state.tab === 'jobsite' && !unlockedPlaces.has('jobsite'));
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

// 進行（state.phase）ごとに、どのタブのページに出すか。
const phaseTabs = {
  home: 'madorica',
  written: 'written', failed: 'written', passed: 'written',
  practical: 'practical', retry: 'practical', hired: 'practical'
};
// 進行が変わったときに呼ぶ。その場面のタブを（まだなければ増やして）表示し、ページを組み上げ直す。
function render() {
  const id = phaseTabs[state.phase];
  if (id !== 'madorica') revealTab('written');
  if (id === 'practical') revealTab('practical');
  showTab(id);
  ({ madorica: renderHome, written: renderWritten, practical: renderPractical })[id](true);
  showProgress(currentProgress());
}
// 各ページを描く。enter は画面移動として段階描画し、先頭までスクロールするとき true。
// 表示していないタブのページを描き直すとき（ボタンの文言の更新など）は false にする。
function renderHome(enter = false) {
  if (enter) setPageEnter(viewport, true);
  pages.madorica.innerHTML = homepage(isTabOpen('written'));
  finishPage('madorica', enter);
}
function renderWritten(enter = false) {
  if (enter) setPageEnter(viewport, true);
  const view = pages.written;
  const passed = state.phase !== 'written' && state.phase !== 'failed';
  if (state.phase === 'written') {
    view.innerHTML = writtenExam();
    progress();
  } else if (state.phase === 'failed') {
    view.innerHTML = result('WEB EXAM', '不合格',
      state.attempts === 1 ? '残念ながら、今回は採用基準に達しませんでした。' :
        'もう一度、' + state.wrong.map(n => '問' + n).join('・') + 'をご確認ください。',
      '<button class="primary" data-action="retry">もう一度受験する　→</button>');
  } else {
    view.innerHTML = state.writtenReview ? writtenExam(true) : passedPage();
  }
  view.dataset.path = !passed ? state.phase : state.writtenReview ? 'review' : 'passed';
  tabButton('written').toggleAttribute('data-passed', passed);
  finishPage('written', enter);
}
function renderPractical(enter = false) {
  finalPuzzle.unmount();
  if (enter) setPageEnter(viewport, true, state.phase === 'hired');
  const view = pages.practical;
  switch (state.phase) {
    case 'practical':
      finalPuzzle.mount(view, passed => {
        state.phase = passed ? 'hired' : 'retry';
        playSound(passed ? 'hired' : 'practicalFailed');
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
      view.innerHTML = result('PRACTICAL EXAM', '実技試験　不合格', '今回の試験は終了しました。Web試験の合格は有効です。',
        `<button class="primary" data-action="practice">実技の第${state.practicalStep + 1}問から再挑戦　→</button>`);
      break;
    case 'hired':
      view.innerHTML = result('WELCOME', '見事採用です。', 'これから社長からご連絡があります。');
      break;
  }
  view.dataset.path = state.phase;
  tabButton('practical').toggleAttribute('data-passed', state.phase === 'hired');
  finishPage('practical', enter);
}
function finishPage(id, enter) {
  pages[id].querySelectorAll('[data-icon]').forEach(drawIcon);
  if (enter) {
    tabScroll[id] = 0;
    if (state.tab === id) viewport.scrollTop = 0;
  }
  updateAddress();
}

function progress() {
  $('#progress').textContent = '回答済み ' + state.answers.filter(Boolean).length + ' / ' + game.questions.length;
}
viewport.addEventListener('change', event => {
  const index = Number(event.target.dataset.question);
  if (!Number.isInteger(index)) return;
  state.answers[index] = Number(event.target.value);
  progress();
});
viewport.addEventListener('click', event => {
  // 会社案内の目次はゲーム内だけで移動し、実際のブラウザ履歴には残さない。
  const link = event.target.closest('.home a[href^="#"]');
  if (link) {
    event.preventDefault();
    const destination = pages.madorica.querySelector(link.hash);
    destination.focus({preventScroll: true});
    destination.scrollIntoView({block: 'start'});
    return;
  }
  const prompt = event.target.closest('.prompt');
  if (prompt) {
    window.getSelection().selectAllChildren(prompt);
    return;
  }
  // ラベルを押したときも、ここに来るのは選択肢そのもののクリックの1回だけ。
  if (event.target.matches('input[type="radio"]')) playSound('answerSelect');
  // 同じ番号を続けて押しても change は発生しないため、問５の順番はクリックごとに記録する。
  if (event.target.matches('input[data-spell]')) {
    state.history.push(Number(event.target.value));
    state.history = state.history.slice(-game.sequence.length);
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  switch (button.dataset.action) {
    // 会社案内の「Web試験を受ける」。受験を始めた後は「試験に戻る」になり、Web試験のタブを出すだけ。
    case 'start':
      if (state.phase !== 'home') return showTab('written');
      state.phase = 'written';
      render();
      break;
    case 'retry':
      state.answers = [];
      state.history = [];
      state.phase = 'written';
      render();
      break;
    // 合格ページ・見直しの「実技試験に進む」。実技を始めた後は、実技試験のタブを出すだけ。
    case 'practical':
      if (state.phase !== 'passed') return showTab('practical');
      state.phase = 'practical';
      state.practicalStep = 0;
      render();
      break;
    // 不合格後の再挑戦は、間違えた問（たどり着いた最後の問）から始める。
    case 'practice':
      state.phase = 'practical';
      render();
      break;
    case 'review':
    case 'passed-page':
      state.writtenReview = button.dataset.action === 'review';
      renderWritten(true);
      break;
  }
});
viewport.addEventListener('submit', event => {
  if (event.target.id !== 'examform') return;
  event.preventDefault();
  if (state.phase !== 'written') return;
  state.wrong = gradeWritten(state.answers, state.history);
  state.attempts++;
  state.writtenReview = false;
  state.phase = state.wrong.length ? 'failed' : 'passed';
  playSound(state.wrong.length ? 'writtenFailed' : 'writtenPassed');
  render();
  if (state.attempts === 1) setTimeout(unlockChat, game.timing.chatAfterFirstFail);
});

// タブは進行に合わせて増える：マドリカ不動産 → Web試験（受験開始）→ 魔法就職（同期のURL）→ 実技試験（Web試験合格後）。
// 切り替えでは隠すだけにして描き直さない。描き直すと、実技の途中の配置や筆記の回答途中のスクロール位置が失われるため。
// マドリカ不動産のサイトの3タブは #viewport を共有し、スクロール位置はタブごとに覚えておく。
const tabViews = { madorica: viewport, written: viewport, practical: viewport, jobsite: $('#jobsite-view') };
const tabButton = id => $('.tab[data-tab="' + id + '"]');
const isTabOpen = id => !tabButton(id).hidden;
// enter は初めて開くときだけ true。鍵を開けて描き直すときは段階描画をせず、reveal で続きだけをふわっと出す。
function renderJobsite(enter = false, reveal = false) {
  const view = tabViews.jobsite;
  const scroll = view.scrollTop;
  setPageEnter(view, enter);
  view.innerHTML = jobsitePage({reveal});
  view.querySelectorAll('[data-icon]').forEach(drawIcon);
  view.scrollTop = scroll;
}
tabViews.jobsite.style.setProperty('--reveal-duration', game.spellCasts.unlock.revealDuration + 'ms');
// 魔法就職のページを開いたままカギアケールを使ったとき（spell-cast.js）。口コミの続きが現れ、進行度が進む。
function unlockJobsite() {
  unlockedPlaces.add('jobsite');
  renderJobsite(false, true);
  updateAddress();
  updateWrittenProgress();
}
const tabScroll = {};
function showTab(id) {
  if (id === state.tab) return;
  tabScroll[state.tab] = tabViews[state.tab].scrollTop;
  state.tab = id;
  // 非表示から戻すとアニメーションが最初から再生されるため、先に止めておく。
  setPageEnter(tabViews[id], false);
  viewport.hidden = !(id in pages);
  tabViews.jobsite.hidden = id !== 'jobsite';
  for (const [name, page] of Object.entries(pages)) page.hidden = name !== id;
  document.querySelectorAll('.tab').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.tab === id)));
  $('#browser').dataset.activeTab = id;
  tabViews[id].scrollTop = tabScroll[id] || 0;
  updateAddress();
}
// タブを増やす。2つ目のタブが開くまでタブ行は出さない。
// 増えたタブに合わせて、ほかのページのボタンの文言（「試験に戻る」「実技試験に戻る」）も描き直す。
function revealTab(id) {
  if (isTabOpen(id)) return;
  tabButton(id).hidden = false;
  $('.tabs').hidden = false;
  if (id === 'written') renderHome();
  if (id === 'practical') renderWritten();
}
// 同期のメッセージのリンクから開く（魔法就職）。
function openTab(id) {
  const firstOpen = !isTabOpen(id);
  revealTab(id);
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
$('#dismiss-spell').onclick = () => {
  playSound('spellDialogClose');
  spellDialog.close();
};
// ダイアログ表示中は、魔法を使う左下のスタートボタンを矢印で指す。
// OSバーが隠れている（狭い画面でソフトキーボードが出ている）ときは矢印を出さない。
const spellPointer = spellDialog.querySelector('.spell-pointer');
function pointToStartButton() {
  const rect = $('#start-button').getBoundingClientRect();
  spellPointer.hidden = rect.width === 0;
  spellPointer.style.setProperty('--pointer-x', rect.left + rect.width / 2 + 'px');
  spellPointer.style.setProperty('--pointer-y', rect.top + 'px');
}
addEventListener('resize', () => { if (spellDialog.open) pointToStartButton(); });

function showSpellEffect(id) {
  if (id === 'expand') finalPuzzle.updateAction();  // 右下の欄もズーム率に替わる
  if (id === 'rescue' && $('.rescue-action')) showRescueAction();

  // 題名は魔法の種類と名前（例：解錠魔法　カギアケール）。幅が足りないときは種類と名前の間で折り返す。
  const [type, name] = [game.spellCasts[id].type, game.spells[id]].map(text => {
    const part = document.createElement('span');
    part.textContent = text;
    return part;
  });
  $('#spell-title').replaceChildren(type, '　', name);
  $('#spell-description').textContent = game.spellEffects[id];
  $('#spell-guide').textContent = game.spellGuide;
  spellDialog.showModal();
  pointToStartButton();
  playSound('spellLearned');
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
  // 左下のスタートメニューに新しい魔法が増えたことを知らせる（spell-cast.js）。
  spellMenu.markNew();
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
  if (mine) playSound('messageSend');
  else playSound('messageReceive', {yields: true, holdsQuiet: false});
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
// 効果音と音楽（ファイルと音量は sound-settings.js の soundSettings。content.js の game.sounds から参照する）。
// ブラウザーは操作の前に音を出せないため、最初の操作で再生環境を作り、そこで全部の音源を読み込む。
// 読み込みが済んでいない音は鳴らさない（遅れて鳴ると操作とずれるため）。
let audio;
const soundBuffers = new Map();
// 他の音が鳴っている間は、受信音を重ねない。
let quietUntil = 0;
let music = null;
// すべての音が最後に通る出口。タスクバーの音量（volume-control.js）をここに掛ける。0 で無音、1 で最大。
let outputGain = null;
let outputLevel = 1;
function setOutputLevel(level) {
  outputLevel = level;
  // 鳴っている曲の音量もその場で変わる。急に変えるとプツッと鳴るため、ごく短くなめらかに変える。
  if (outputGain) outputGain.gain.setTargetAtTime(level, audio.currentTime, 0.015);
}
function enableAudio() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  if (!audio) {
    audio = new AudioEngine();
    outputGain = audio.createGain();
    outputGain.gain.value = outputLevel;
    outputGain.connect(audio.destination);
    loadSounds();
  }
  if (audio.state === 'suspended') audio.resume();
}
for (const type of ['pointerdown', 'keydown', 'click']) document.addEventListener(type, enableAudio, true);
function loadSounds() {
  const sounds = [...Object.values(game.sounds), ...Object.values(game.spellCasts).map(cast => cast.changeSound)];
  for (const file of new Set(sounds.map(sound => sound?.file).filter(Boolean))) {
    fetch(file)
      .then(response => response.arrayBuffer())
      .then(data => audio.decodeAudioData(data))
      .then(buffer => soundBuffers.set(file, buffer))
      .catch(() => console.warn('効果音を読み込めませんでした: ' + file));
  }
}
// 音を1回鳴らす。sound は game.sounds の名前か、{file, volume}。鳴らした音の再生と音量の部品を返す。
// yields: 他の音が鳴っている間は鳴らさない。holdsQuiet: 鳴っている間、yields の音を止める。
function playSound(sound, {yields = false, holdsQuiet = true} = {}) {
  const {file, volume} = typeof sound === 'string' ? game.sounds[sound] ?? {} : sound ?? {};
  const buffer = soundBuffers.get(file);
  if (!audio || !buffer || !volume) return null;
  const start = audio.currentTime;
  if (yields && start < quietUntil) return null;
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  // 音量は 0（鳴らない）〜1（最大）。範囲外の値は 0〜1 に収める。
  const toUnitRange = value => Math.min(1, Math.max(0, Number(value) || 0));
  gain.gain.value = toUnitRange(volume) * toUnitRange(game.masterVolume);
  source.connect(gain).connect(outputGain);
  source.start(start);
  if (holdsQuiet) quietUntil = Math.max(quietUntil, start + buffer.duration);
  return {source, gain};
}
// 曲は1つだけ流す。止めるときはフェードアウトする。
function playMusic(name) {
  stopMusic();
  music = playSound(name, {holdsQuiet: false});
}
function stopMusic() {
  if (!music) return;
  const {source, gain} = music;
  const end = audio.currentTime + game.musicFadeOut;
  gain.gain.setValueAtTime(gain.gain.value, audio.currentTime);
  gain.gain.linearRampToValueAtTime(0, end);
  source.stop(end);
  music = null;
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
  call.querySelectorAll('.responses button').forEach(button => {
    button.onclick = () => {
      playSound('callAnswer');
      next();
    };
  });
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
  playMusic('endingMusic');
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
  const {invitation, venue, lines} = game.epilogue;
  const {epilogueFirstLine, epilogueLine} = game.timing;
  showProgress(stageIndex('epilogue'));
  stopMusic();
  blackout(() => {
    call.innerHTML = `<section class="epilogue">
      <canvas class="toilet" role="img" aria-label="トイレの個室"></canvas>
      <div class="invitation">
        ${icon('mail')}<small class="micro">INVITATION</small>
        <strong>${invitation}</strong>
        <small>会場　${venue}</small>
      </div>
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

// 後日談で同期を助けに行く。選択肢のボタンと、スタートメニューのタスケールの両方から呼ぶ。
function rescueFriends() {
  location.assign(game.storeUrl);
}
function showRescueAction() {
  const action = $('.rescue-action');
  if (learnedSpells.has('rescue')) {
    action.innerHTML = castButton('rescue');
    action.querySelector('button').onclick = rescueFriends;
    return;
  }
  // 通話ダイアログの外にあるメッセージを使えるよう、後日談を一時的に閉じる。
  action.innerHTML = '<button class="plain">同期に相談する</button>';
  action.querySelector('button').onclick = () => {
    call.close();
    showTab('practical');
    setPageEnter(viewport, true);
    pages.practical.innerHTML = result('MESSAGES', '同期の力を借りよう', 'メッセージで同期に相談してみましょう。',
      '<button class="primary">後日談に戻る</button>');
    pages.practical.querySelector('button').onclick = openCall;
    consultFriends('rescue');
  };
}

// OSバーの進行度。番号は content.js の progress.stages の並び順。
const osbar = $('#osbar');
const progressStages = game.progress.stages;
const progressStart = $('#progress-start');
const stageIndex = id => progressStages.findIndex(stage => stage.id === id);
const currentProgress = () => progressIndex(state.phase,
  { practicalStep: state.practicalStep, attempts: state.attempts, jobsiteShared: state.jobsiteShared, jobsiteUnlocked: unlockedPlaces.has('jobsite') });
function updateWrittenProgress() {
  if (state.phase === 'written' || state.phase === 'failed') showProgress(currentProgress());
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
  // 口コミの続きを読む段階からは、魔法就職の鍵も開けた状態で始める。
  if (index >= stageIndex('jobsite2')) unlockedPlaces.add('jobsite');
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
