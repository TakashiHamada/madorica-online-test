// マドリカ不動産のサイト。ブラウザの3つのタブ（会社案内・Web試験・実技試験）のページと、受験の進行。
// 会社案内の中身は company.js、問５の間取り図は written-plan.js、実技の間取りパズルは practical-puzzle.js。
// 問題と正答は content.js の game.questions、見た目は site.css。

// ---- ページの部品 ----
// サイトのヘッダー。data-assemble は画面移動のときの段階描画の段（page-assemble.css）。
const siteHeader = `<header class="site-header" data-assemble="header"><span class="site-brand">マドリカ不動産</span><small>MADORICA REAL ESTATE</small></header>`;

// 合否などを知らせるページ。actions は文の下に置くボタンなどの HTML。
function resultPage(label, heading, text, actions = '') {
  return siteHeader + `<section class="result" data-assemble><small class="micro">${label}</small>
    <h2>${heading}</h2><p>${text}</p>${actions}</section>`;
}

// 筆記の問題。review は合格後の見直しで、回答は変えられないが、問題文は押して選び、同期に送れる。
function writtenExamPage(review = false) {
  const questions = game.questions.map(([prompt, options], index) => {
    // 問５だけは問題文がなく（null）、魔法文字と間取り図を出す。押した順番も答えになる（data-ordered）。
    const isMagic = prompt === null;
    const choices = options.map((text, i) => `<label class="option">
      <input type="radio" ${isMagic ? 'data-ordered' : 'required'} name="q${index}" data-question="${index}" value="${i+1}" ${state.answers[index] === i+1 ? 'checked' : ''}>
      <b>${i+1}</b> ${text}</label>`).join('');
    return `<fieldset class="question" data-assemble="late"${review ? ' disabled' : ''}><legend>問 ${index+1}</legend>
      <p class="prompt${isMagic ? ' magic' : ''}">${prompt ?? game.magic.written}</p>
      ${isMagic ? writtenPlan() : ''}
      ${choices}
    </fieldset>`;
  }).join('');
  if (review) {
    return siteHeader + `<div class="inner"><div data-assemble><small class="micro">REVIEW</small>
      <h2 class="section-title">Web試験の見直し</h2>
      <p class="muted">合格済みの試験です。回答は変更できません。問題文を押すと全体が選ばれるので、コピーしてメッセージで同期に送れます。</p>
      <span class="exam-progress">合格済み</span></div>
      ${questions}
      <div class="result-actions" data-assemble="late">${practicalButton()}<button type="button" class="plain" data-action="passed-page">合格ページに戻る</button></div></div>`;
  }
  return siteHeader + `<div class="inner"><div data-assemble><small class="micro">RECRUITMENT EXAM</small>
    <h2 class="section-title">これより、マドリカ不動産適性検査を行います。</h2>
    <p class="muted">あなたの考えに最も近いものを正直に答えてください。</p>
    <span class="exam-progress" id="progress"></span></div>
    <form id="examform">${questions}<button class="primary" data-assemble="late">回答を送信する　→</button></form></div>`;
}
function showAnsweredCount() {
  $('#progress').textContent = '回答済み ' + state.answers.filter(Boolean).length + ' / ' + game.questions.length;
}

// 実技試験のタブがまだなければ「進む」、もう開いていれば「戻る」。どちらも実技試験のタブを出す。
function practicalButton() {
  const label = isTabOpen('practical') ? '実技試験に戻る' : '実技試験に進む';
  return `<button type="button" class="primary" data-action="practical">${label}　→</button>`;
}
// Web試験に合格した直後の中間ページ。実技試験へ進むほか、問題を見直して同期に送れる（タスケールの取り逃しの救済）。
function passedPage() {
  return resultPage('WEB EXAM', 'おめでとうございます。', 'Web試験合格です。次は実技試験に進みます。',
    `<div class="result-actions">${practicalButton()}<button type="button" class="plain" data-action="review">問題を見直す</button></div>
    <p class="muted">「問題を見直す」では、Web試験の問題と自分の回答をいつでも確かめられます。</p>`);
}

// ---- 各タブのページを描く ----
// enter は画面移動として段階描画し、先頭までスクロールするとき true。
// 表示していないタブのページを描き直すとき（ボタンの文言の更新など）は false にする。
function renderHome(enter = false) {
  if (enter) setPageEnter(viewport, true);
  pages.madorica.innerHTML = homepage(isTabOpen('written'));
  finishPage('madorica', enter);
}
function renderWritten(enter = false) {
  if (enter) setPageEnter(viewport, true);
  const page = pages.written;
  const passed = state.phase !== 'written' && state.phase !== 'failed';
  if (state.phase === 'written') {
    page.innerHTML = writtenExamPage();
    showAnsweredCount();
  } else if (state.phase === 'failed') {
    page.innerHTML = resultPage('WEB EXAM', '不合格',
      state.attempts === 1 ? '残念ながら、今回は採用基準に達しませんでした。' :
        'もう一度、' + state.wrong.map(n => '問' + n).join('・') + 'をご確認ください。',
      '<button class="primary" data-action="retry-written">もう一度受験する　→</button>');
  } else {
    page.innerHTML = state.writtenReview ? writtenExamPage(true) : passedPage();
  }
  page.dataset.path = !passed ? state.phase : state.writtenReview ? 'review' : 'passed';
  tabButton('written').toggleAttribute('data-passed', passed);
  finishPage('written', enter);
}
function renderPractical(enter = false) {
  practicalPuzzle.unmount();
  if (enter) setPageEnter(viewport, true, state.phase === 'hired');
  const page = pages.practical;
  switch (state.phase) {
    case 'practical':
      practicalPuzzle.mount(page, state.practicalStep, {onNextStep: showNextPractical, onFinish: finishPractical});
      break;
    case 'retry':
      page.innerHTML = resultPage('PRACTICAL EXAM', '実技試験　不合格', '今回の試験は終了しました。Web試験の合格は有効です。',
        `<button class="primary" data-action="retry-practical">実技の第${state.practicalStep + 1}問から再挑戦　→</button>`);
      break;
    case 'hired':
      page.innerHTML = resultPage('WELCOME', '見事採用です。', 'これから社長からご連絡があります。');
      break;
  }
  page.dataset.path = state.phase;
  tabButton('practical').toggleAttribute('data-passed', state.phase === 'hired');
  finishPage('practical', enter);
}
function finishPage(id, enter) {
  drawIcons(pages[id]);
  if (enter) {
    tabScroll[id] = 0;
    if (state.tab === id) viewport.scrollTop = 0;
  }
  updateAddress();
}

// ---- 受験の進行 ----
// 場面（state.phase）ごとに、どのタブのページに出すか。
const phaseTabs = {
  home: 'madorica',
  written: 'written', failed: 'written', passed: 'written',
  practical: 'practical', retry: 'practical', hired: 'practical'
};
// 場面を進める。その場面のタブを（まだなければ増やして）表示し、ページを組み上げ直す。
// タブが増えたら、前のページのボタンの文言（「試験に戻る」「実技試験に戻る」）も描き直す。
function enterPhase(phase) {
  state.phase = phase;
  const tab = phaseTabs[phase];
  if (tab !== 'madorica' && revealTab('written')) renderHome();
  if (tab === 'practical' && revealTab('practical')) renderWritten();
  showTab(tab);
  ({ madorica: renderHome, written: renderWritten, practical: renderPractical })[tab](true);
  showCurrentProgress();
}
function submitWritten() {
  state.wrong = gradeWritten(state.answers, state.history);
  state.attempts++;
  state.writtenReview = false;
  const failed = state.wrong.length > 0;
  playSound(failed ? 'writtenFailed' : 'writtenPassed');
  enterPhase(failed ? 'failed' : 'passed');
  // 1回目は合否によらず、少し待ってから同期のメッセージが始まる。
  if (state.attempts === 1) setTimeout(startChat, game.timing.chatAfterFirstFail);
}
// 次の問へ進むときも画面移動として組み上げる（タブを切り替えた後でも再生されるように入れ直す）。
function showNextPractical(step) {
  setPageEnter(viewport, true);
  state.practicalStep = step;
  showCurrentProgress();
}
function finishPractical(passed) {
  playSound(passed ? 'hired' : 'practicalFailed');
  enterPhase(passed ? 'hired' : 'retry');
  if (passed) setTimeout(startCall, game.timing.hired);
}

// ---- 操作 ----
// ページのボタン（data-action）を押したときの動き。
const siteActions = {
  // 会社案内の「Web試験を受ける」。受験を始めた後は「試験に戻る」になり、Web試験のタブを出すだけ。
  start() {
    if (state.phase === 'home') enterPhase('written');
    else showTab('written');
  },
  'retry-written'() {
    state.answers = [];
    state.history = [];
    enterPhase('written');
  },
  // 合格ページ・見直しの「実技試験に進む」。実技を始めた後は、実技試験のタブを出すだけ。
  practical() {
    if (state.phase === 'passed') enterPhase('practical');
    else showTab('practical');
  },
  // 不合格後の再挑戦は、間違えた問（たどり着いた最後の問）から始める。
  'retry-practical'() {
    enterPhase('practical');
  },
  review() {
    state.writtenReview = true;
    renderWritten(true);
  },
  'passed-page'() {
    state.writtenReview = false;
    renderWritten(true);
  }
};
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
  // 問題文は、押すと全体が選ばれる。
  const prompt = event.target.closest('.prompt');
  if (prompt) {
    window.getSelection().selectAllChildren(prompt);
    return;
  }
  // 選択肢。ラベルを押したときも、ここに来るのは選択肢そのもののクリックの1回だけ。
  if (event.target.matches('input[type="radio"]')) {
    playSound('answerSelect');
    // 同じ番号を続けて押しても change は発生しないため、問５の順番はクリックごとに記録する。
    if (event.target.matches('[data-ordered]')) {
      state.history = [...state.history, Number(event.target.value)].slice(-game.sequence.length);
    }
    return;
  }
  const button = event.target.closest('[data-action]');
  if (button) siteActions[button.dataset.action]();
});
viewport.addEventListener('change', event => {
  const index = Number(event.target.dataset.question);
  if (!Number.isInteger(index)) return;
  state.answers[index] = Number(event.target.value);
  showAnsweredCount();
});
viewport.addEventListener('submit', event => {
  if (event.target.id !== 'examform') return;
  event.preventDefault();
  submitWritten();
});
