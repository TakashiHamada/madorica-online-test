// 画面右下のヒント。タスクバーの進行度の左のボタンで、右下に小さなヒントウィンドウを開く。
// 文章は content.js の game.hints で、いまの進行度（progress.stages）の分だけを出す。
// 1段ずつ本文の高さいっぱいに並べ、下へスクロールするほど具体的になり、最後が答え。
// ウィンドウはOSバーの中に置き、通話・クリア画面・隠しの後日談でもOSバーごと #call の中へ移る（call.js）。
const hintWindow = (() => {
  const button = document.querySelector('#hint-button');
  const panel = document.querySelector('#hint-window');
  const body = panel.querySelector('.hint-body');
  const stageName = panel.querySelector('.hint-stage');
  let shownStage = null;
  // OSバーを付け替えると、本文のスクロール位置が先頭に戻るため覚えておく。
  let scroll = 0;

  function paragraph(className, text) {
    const element = document.createElement('p');
    element.className = className;
    element.textContent = text;
    return element;
  }
  function render(stage) {
    const {stepHeading, answerHeading, more, toAnswer, stages} = game.hints;
    const steps = stages[stage.id] ?? [];
    stageName.textContent = stage.label;
    body.replaceChildren(...steps.map((text, i) => {
      const isAnswer = i === steps.length - 1;
      const section = document.createElement('section');
      section.className = isAnswer ? 'hint-step hint-answer' : 'hint-step';
      const heading = document.createElement('h3');
      heading.textContent = isAnswer ? answerHeading : stepHeading + ' ' + (i + 1);
      section.append(heading, paragraph('hint-text', text));
      if (!isAnswer) section.append(paragraph('hint-more', i === steps.length - 2 ? toAnswer : more));
      return section;
    }));
    scroll = body.scrollTop = 0;
  }
  // 進行度が変わったら、その場面のヒントを先頭から出し直す。
  function show(index) {
    const stage = game.progress.stages[index];
    if (!stage || stage.id === shownStage) return;
    shownStage = stage.id;
    render(stage);
  }
  function restoreScroll() {
    body.scrollTop = scroll;
  }
  function setOpen(open) {
    if (open === panel.hidden) playSound(open ? 'hintOpen' : 'hintClose');
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) restoreScroll();
  }
  body.addEventListener('scroll', () => { scroll = body.scrollTop; });
  button.onclick = () => setOpen(panel.hidden);
  panel.querySelector('.hint-close').onclick = () => {
    setOpen(false);
    button.focus();
  };
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    // 通話画面（モーダル）の Esc の既定動作も止める。
    event.preventDefault();
    setOpen(false);
    button.focus();
  });
  // タスケール（spell-cast.js）で案内役を呼んだときに開く。
  const open = () => setOpen(true);
  return {show, restoreScroll, open, panel};
})();
