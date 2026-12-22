// デスクトップに並ぶ2つのウィンドウ（ブラウザ #browser とメッセージ #chat）の、どちらを手前にするか。
// パソコンでは重ねて置き、スマホでは手前の1つだけを出す（配置は style.css と chat.css）。
// 切り替えではブラウザやチャットを描き直さず、入力と配置を保つ。
function bringForward(id) {
  state.front = id;
  const chatActive = id === 'chat';
  $('#browser').classList.toggle('front', !chatActive);
  $('#chat').classList.toggle('front', chatActive);
  $('#chat').hidden = !state.attempts || (mobile.matches && !chatActive);
  $('#browser').inert = mobile.matches && chatActive;
  // メッセージを開いている間は、開くボタンを出さない。使えるようになる前も、左のアイコンと同じく出さない。
  $('#open-chat').hidden = chatActive || $('[data-front="chat"]').hidden;
  if (chatActive) {
    // スマホでは閉じると非表示になり位置が失われるため、開くたびに最新の発言へ送る。
    if (state.unread || mobile.matches) scrollMessages();
    state.unread = 0;
    showUnread();
  } else if ($('#chat').contains(document.activeElement)) {
    document.activeElement.blur();
    // iPhone では、入力中にキーボードが画面全体を押し上げ、閉じた後もずれたまま上のタブが隠れることがあるので、戻しておく。
    if (mobile.matches) scrollTo(0, 0);
  }
  if (!$('#chat').hidden) playWaitingOpening();
}

// ウィンドウのどこかに触れると手前に出る。
for (const frame of document.querySelectorAll('.window')) {
  for (const event of ['pointerdown', 'focusin']) {
    frame.addEventListener(event, () => {
      if (frame.id !== state.front) bringForward(frame.id);
    });
  }
}
// 左のアイコン（パソコン）と、右下の開くボタン・題名の右端の×（スマホ）。
document.querySelectorAll('[data-front]').forEach(button => {
  button.onclick = () => bringForward(button.dataset.front);
});
// 押したボタンは隠れるので、フォーカスを相手のボタンへ移す。
$('#open-chat').onclick = () => {
  bringForward('chat');
  $('#close-chat').focus();
};
$('#close-chat').onclick = () => {
  bringForward('browser');
  $('#open-chat').focus();
};
mobile.addEventListener('change', () => bringForward(state.front));
