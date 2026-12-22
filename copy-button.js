// 同期に送る文（筆記の問題文と、魔法文字）を押すと全体を選び、その横に「コピー」ボタンを出す。見た目は copy-button.css。
// ボタンはブラウザのウィンドウの中に1つだけ用意し、押した文のそばへ動かして使い回す。
{
  const copyable = '.prompt, .magic';
  const labels = {ready: 'コピー', copied: 'コピーしました', failed: 'コピーできません'};
  const resultTime = 1800;  // 「コピーしました」を出しておく時間（ミリ秒）
  const gap = 8;            // 文とボタンの間（px）

  const frame = $('#browser');
  const label = create('span');
  const button = create('button', {type: 'button', className: 'copy-button', innerHTML: icon('copy')}, label);
  button.setAttribute('aria-live', 'polite');
  drawIcons(button);
  let target = null;
  let resultTimer;

  function setLabel(name) {
    clearTimeout(resultTimer);
    label.textContent = labels[name];
    button.dataset.result = name;
    place();
  }
  function select() {
    window.getSelection().selectAllChildren(target);
  }
  function show(text) {
    target = text;
    select();
    // 筆記ではページと一緒にスクロールするようページの中に、ブラウザの下端の魔法文字ではその行の中に置く。
    // 合格後の見直しの問題は fieldset ごと無効なので、その中には置かない。
    (text.closest('#written-page, .status') ?? frame).append(button);
    setLabel('ready');
  }
  function hide() {
    clearTimeout(resultTimer);
    button.remove();
    target = null;
  }
  // 最後の行の右に置く。幅が足りないときは、文の右上に置く。
  function place() {
    if (!target?.isConnected || !button.isConnected) return;
    const range = document.createRange();
    range.selectNodeContents(target);
    const lines = [...range.getClientRects()].filter(line => line.width > 0);
    if (!lines.length) return;
    const last = lines.at(-1);
    const area = target.closest('.question, .status');
    const right = area.getBoundingClientRect().right - parseFloat(getComputedStyle(area).paddingRight);
    const origin = button.parentElement.getBoundingClientRect();
    // 押して表示が長くなっても別の場所へ跳ばないよう、いちばん長い表示が入るかどうかで決める。
    const current = label.textContent;
    const widest = Math.max(...Object.values(labels).map(text => {
      label.textContent = text;
      return button.offsetWidth;
    }));
    label.textContent = current;
    const {offsetWidth: width, offsetHeight: height} = button;
    const fits = last.right + gap + widest <= right;
    const x = fits ? last.right + gap : right - width;
    const y = fits ? (last.top + last.bottom - height) / 2 : lines[0].top - gap / 2 - height;
    button.style.left = Math.round(x - origin.left - button.parentElement.clientLeft) + 'px';
    button.style.top = Math.round(y - origin.top - button.parentElement.clientTop) + 'px';
  }

  // https と localhost 以外では navigator.clipboard が使えないので、選択した文をコピーする昔の方法に切り替える。
  async function copy() {
    const text = target;
    let copied = false;
    try {
      await navigator.clipboard.writeText(text.textContent.trim());
      copied = true;
    } catch {
      if (target === text) {
        select();
        copied = document.execCommand('copy');
      }
    }
    // 待っている間に別の文を押したり閉じたりしていたら、表示は変えない。
    if (target !== text) return;
    setLabel(copied ? 'copied' : 'failed');
    resultTimer = setTimeout(() => setLabel('ready'), resultTime);
  }

  // 押したときに、文の選択が外れないようにする。
  button.addEventListener('mousedown', event => event.preventDefault());
  button.onclick = copy;
  frame.addEventListener('click', event => {
    if (button.contains(event.target)) return;
    const text = event.target.closest(copyable);
    if (text) show(text);
    else hide();
  });
  document.addEventListener('click', event => {
    if (!frame.contains(event.target)) hide();
  });
  addEventListener('resize', place);
}
