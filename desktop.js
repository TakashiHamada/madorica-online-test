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

// ウィンドウのどこかに触れると手前に出る。
for (const frame of document.querySelectorAll('.window')) {
  for (const event of ['pointerdown', 'focusin']) {
    frame.addEventListener(event, () => {
      if (frame.id !== state.front) bringForward(frame.id);
    });
  }
}
// 左のアイコン（パソコン）と、下の丸いボタン（スマホ）。
document.querySelectorAll('[data-front]').forEach(button => {
  button.onclick = () => bringForward(button.dataset.front);
});
$('#open-chat').onclick = () => bringForward('chat');
$('#close-chat').onclick = () => bringForward('browser');
mobile.addEventListener('change', () => bringForward(state.front));
