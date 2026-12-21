// 画面右下のヒント。OSバーの進行度の左のボタンで、右下に小さなヒントウィンドウを開く。見た目は hint.css。
// 文章は content-hints.js の game.hints で、いまの進行度（progress.stages）の分だけを出す。
// 1段ずつ本文の高さいっぱいに並べ、下へスクロールするほど具体的になり、最後が答え。
// ほかのウィンドウを操作しながら読めるよう、窓の外を押しても閉じない。
const hintWindow = (() => {
  const panel = $('#hint-window');
  const body = panel.querySelector('.hint-body');
  const stageName = panel.querySelector('.hint-stage');
  let shownStage = null;
  // 本文のスクロール位置。OSバーを #call の中へ付け替えると先頭に戻るため、覚えておく（call.js）。
  let scroll = 0;
  body.addEventListener('scroll', () => { scroll = body.scrollTop; });
  function restoreScroll() {
    body.scrollTop = scroll;
  }

  const {setOpen, dismiss} = osbarPopup($('#hint-button'), panel, (open, changed) => {
    if (changed) playSound(open ? 'hintOpen' : 'hintClose');
    if (open) restoreScroll();
  });
  panel.querySelector('.hint-close').onclick = dismiss;

  // 進行度が変わったら、その場面のヒントを先頭から出し直す。
  function show(index) {
    const stage = game.progress.stages[index];
    if (stage.id === shownStage) return;
    shownStage = stage.id;
    stageName.textContent = stage.label;
    body.replaceChildren(...hintSteps(game.hints.stages[stage.id]));
    scroll = body.scrollTop = 0;
  }
  // 1段ずつの見出しと本文。最後の1段が答えで、それ以外の段の下には、続きがあることを知らせる一言を添える。
  function hintSteps(steps) {
    const {stepHeading, answerHeading, more, toAnswer} = game.hints;
    const last = steps.length - 1;
    return steps.map((text, i) => {
      const section = create('section', {className: i === last ? 'hint-step hint-answer' : 'hint-step'},
        create('h3', {textContent: i === last ? answerHeading : stepHeading + ' ' + (i + 1)}),
        create('p', {className: 'hint-text', textContent: text}));
      if (i < last) section.append(create('p', {className: 'hint-more', textContent: i === last - 1 ? toAnswer : more}));
      return section;
    });
  }

  // タスケール（spell-cast.js）で案内役を呼んだときに開く。
  const open = () => setOpen(true);
  return {show, open, restoreScroll, panel};
})();
