// メッセージアプリのウィンドウ。同期との会話の台本を流し、選択肢と自由入力を受け付ける。
// 台本は content.js、自由入力への返事は chat-replies.js、見た目は chat.css。
// 筆記の「回答を送信する」を初めて押すまでは出さない（startChat）。

// 自分の発言の話し手の名前。同期の話し手は content.js の group.members の呼び名で指定する。
const playerName = 'あなた';

$('#group-title').textContent = game.group.title;
$('#group-members').textContent = [...Object.values(game.group.members), playerName].join('・');

// ---- 発言 ----
// 発言を1つ追加する。line は [話し手, 台詞]。台詞の代わりに {opens: 'jobsite'} と書くと、魔法就職を開くリンクになる。
// quiet は途中開始で会話を一度に並べるとき用。音と未読数を出さない。
function appendMessage([sender, text], quiet = false) {
  const mine = sender === playerName;
  const entry = create('div', {className: mine ? 'msg mine' : 'msg'});
  const face = game.group.faces[sender];
  if (face) {
    entry.classList.add('with-face');
    // 顔は飾り。読み上げは名前で足りるので alt は空にする。
    entry.append(create('img', {className: 'face', src: face, alt: '', width: 96, height: 96}));
  }
  const name = create('b', {textContent: mine ? sender : (game.group.members[sender] ?? sender)});
  const body = create('p');
  if (mine) body.textContent = text;
  else if (text.opens === 'jobsite') {
    body.append(jobsiteLink());
    // 筆記の進行度は、魔法就職のURLを教わった時点でも進む。
    state.jobsiteShared = true;
    updateWrittenProgress();
  } else writeFriendText(body, text, entry);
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
// 同期の台詞に魔法の名前が出てきたら、押すと覚えられるボタンにする（spell-learned.js）。
// 自分の発言には使わない。自分で名前を入力しても習得できないようにするため。
function writeFriendText(body, text, entry) {
  const id = messageSpell(text);
  if (!id) {
    body.textContent = text;
    return;
  }
  const {name} = game.spells[id];
  const [before, after] = text.split(name);
  const button = create('button', {
    type: 'button', textContent: name, disabled: state.learnedSpells.has(id), onclick: () => learnSpell(id, entry)
  });
  button.dataset.learn = id;
  button.setAttribute('aria-label', name + 'を覚える');
  body.append(before, button, after);
}
// 架空のURLへ実際に移動しないよう、リンクはボタンにしてゲーム内ブラウザのタブで開く。
function jobsiteLink() {
  return create('button', {type: 'button', className: 'chatlink', textContent: game.jobsite.url, onclick: () => openJobsite()});
}
function showUnread() {
  document.querySelectorAll('.unread').forEach(el => { el.textContent = state.unread || ''; });
}
function scrollMessages() {
  const log = $('.messages');
  log.scrollTop = log.scrollHeight;
}

// ---- 同期の発言の受信 ----
// 同期の発言は、台本も自由入力への返事もすべてこの1本の列に並べ、前から1つずつ届ける。
// 別々のタイマーで届けると、続けて送ったときに返事が重なって間隔が詰まるため。
const incomingLines = [];
let receiving = false;
let lastReceivedAt = -Infinity;

// 発言を列の最後に加える。何も届いている途中でなければ、delay のあとに届き始める。
function receiveLines(lines, delay = game.timing.reply) {
  incomingLines.push(...lines);
  if (!receiving) receiveNext(delay);
}
// 列の先頭を届ける。選択肢では答えを待ち、選んだ答えへの返事を挟んで続きを届ける。
function receiveNext(delay) {
  const line = incomingLines.shift();
  receiving = Boolean(line);
  if (!line) {
    setCompose('free');
    return;
  }
  if (line.choices) {
    afterMessageDelay(() => offerChoices(line.choices, replies => {
      incomingLines.unshift(...replies);
      receiveNext(game.timing.reply);
    }), game.timing.reply);
    return;
  }
  // すぐに返信や選択をされても、同期の発言どうしの間隔は conversation より短くしない。
  const untilNextLine = lastReceivedAt + game.timing.conversation - performance.now();
  afterMessageDelay(() => {
    appendMessage(line);
    lastReceivedAt = performance.now();
    receiveNext(game.timing.conversation);
  }, Math.max(delay, untilNextLine));
}
// 習得演出を読んでいる間に、背後で次の台詞や選択肢が流れないようにする。閉じた直後に届かないよう、閉じてから待ち直す。
function afterMessageDelay(callback, delay) {
  setTimeout(() => {
    if (spellDialog.open) spellDialog.addEventListener('close', () => afterMessageDelay(callback, delay), {once: true});
    else callback();
  }, delay);
}
function offerChoices(choices, onChoose) {
  $('.choices').replaceChildren(...choices.map(([label, ...replies]) => create('button', {
    type: 'button',
    textContent: label,
    onclick() {
      setCompose('waiting');
      appendMessage([playerName, label]);
      onChoose(replies);
    }
  })));
  setCompose('choices');
  scrollMessages();
}
// 下の欄に何を出すか。free：自由に入力できる、waiting：入力欄を止める、choices：入力欄の代わりに選択肢を出す。
// 台本の最中は自由入力を止め、自由入力への返事が台本に割り込まないようにする。
function setCompose(mode) {
  const form = $('#chatform');
  $('.choices').hidden = mode !== 'choices';
  form.hidden = mode === 'choices';
  for (const control of form.elements) control.disabled = mode !== 'free';
}

// ---- 自由入力 ----
$('#chatform').onsubmit = event => {
  event.preventDefault();
  const input = $('#chatinput');
  const message = input.value.trim();
  if (!message) return;
  appendMessage([playerName, message]);
  input.value = '';
  const replies = chatReplies(message);
  if (replies.some(line => line.choices)) setCompose('waiting');
  else input.focus();
  receiveLines(replies);
};

// ---- メッセージを使えるようにする ----
// スマホの開くボタンは、このあとの bringForward が左のアイコンに合わせて出す。
function showChatButtons() {
  $('[data-front="chat"]').hidden = false;
}
// 最初の会話が、メッセージの画面が出るのを待っているか。
let openingWaiting = false;
// 筆記の初回の送信のあと。パソコンではメッセージの画面が出て、すぐに最初の会話が始まる。
// スマホでは開くボタンに未読の印だけを付け、開くまでは受信も受信音もない。
function startChat() {
  showChatButtons();
  setCompose('waiting');
  enableAudio();
  openingWaiting = true;
  state.unread = 1;
  showUnread();
  bringForward(mobile.matches ? 'browser' : 'chat');
}
// メッセージの画面が出たとき（desktop.js の bringForward）に呼ぶ。待っていた最初の会話を一度だけ始める。
function playWaitingOpening() {
  if (!openingWaiting) return;
  openingWaiting = false;
  // 先に付けておいた未読の印の分は、ここから届く発言で数え直す。
  state.unread = 0;
  showUnread();
  // スマホでは、開いた画面が見えてから届くように少し待つ。
  receiveLines(game.opening, mobile.matches ? game.timing.reply : 0);
}
// 途中開始用。筆記の初回送信より後の場面では、初回の会話を最初の選択肢で済ませた状態でメッセージを開く。
// withJobsite のときは、魔法就職のURLを案内した会話も済ませておく。
function restoreChat(withJobsite) {
  showChatButtons();
  for (const line of game.opening) {
    if (!line.choices) {
      appendMessage(line, true);
      continue;
    }
    const [label, ...replies] = line.choices[0];
    appendMessage([playerName, label], true);
    replies.forEach(reply => appendMessage(reply, true));
  }
  if (withJobsite) {
    state.jobsiteIntroduced = true;
    game.jobsiteIntro.forEach(line => appendMessage(line, true));
  }
  setCompose('free');
  bringForward('browser');
}
