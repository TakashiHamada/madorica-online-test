// ゲームの進行の状態と、そこから決まる判定（筆記の採点・進行度）。画面には触らない。
// 途中開始（app.js の startAt）は、ここの値をその場面の状態にそろえてから画面を出す。
const state = {
  // 今の場面。
  //   home（会社案内）→ written（筆記）⇄ failed（筆記の不合格）→ passed（筆記の合格ページ）
  //   → practical（実技）⇄ retry（実技の不合格）→ hired（採用。このあと電話とクリア画面が #call で進む）
  phase: 'home',

  // ---- Web試験（筆記） ----
  answers: [],           // 問ごとに選んでいる選択肢の番号（1始まり）
  history: [],           // 問５の選択肢を押した順番。判定に使う最後の数回だけを残す
  attempts: 0,           // 「回答を送信する」を押した回数。1回でも押すとメッセージが使える
  wrong: [],             // 直前の送信で間違えた問の番号（1始まり）
  writtenReview: false,  // 合格後のWeb試験タブで、合格ページの代わりに問題の見直しを出しているか

  // ---- 実技試験 ----
  practicalStep: 0,      // 今の問（0始まり）
  zoomUnlocked: false,   // 最終問題でトビダースを使い、間取り図を拡大・縮小できるか。覚えただけではできない

  // ---- 魔法と魔法就職 ----
  // 使える魔法（content.js の game.spells の id）。fromStart の魔法は最初から入っている。覚えた魔法は再受験しても忘れない
  learnedSpells: new Set(Object.keys(game.spells).filter(id => game.spells[id].fromStart)),
  jobsiteIntroduced: false,  // 魔法就職のURLを案内する会話を始めたか。案内は一度だけなので覚えておく
  jobsiteShared: false,      // その会話が進み、URLがメッセージに出たか。ここで進行度が進む
  jobsiteUnlocked: false,    // カギアケールで非公開の投稿の鍵を開けたか。覚えただけでは開かない

  // ---- デスクトップ ----
  front: 'browser',      // 手前のウィンドウ（browser / chat）
  tab: 'madorica',       // ブラウザで表示中のタブ
  unread: 0              // 未読のメッセージの数
};

// 問５は、押した順番の最後の数回が正解の順番と一致すればよい。間違えても、最初の部屋から押し直せる。
function magicSolved(history) {
  const recent = history.slice(-game.sequence.length);
  return game.sequence.every((value, i) => recent[i] === value);
}

// 筆記を採点し、間違えた問の番号（1始まり）を返す。
function gradeWritten(answers, history) {
  const wrong = [];
  game.questions.forEach(([, , correct], index) => {
    const isMagic = index === game.questions.length - 1;
    const valid = isMagic
      ? answers[index] === game.sequence.at(-1) && magicSolved(history)
      : answers[index] === correct;
    if (!valid) wrong.push(index + 1);
  });
  return wrong;
}

// 進行度の段階（content.js の game.progress.stages）が何番目か（0始まり）。
const stageIndex = id => game.progress.stages.findIndex(stage => stage.id === id);

// 進んだ段階をクッキーに覚え、開き直したときに続きから始められるようにする（app.js の askResume）。
// 後から段階を増減しても別の場面にずれないよう、番号ではなく id で覚える。段階の途中の回答や配置は覚えない。
const progressCookie = 'madorica-progress';
function saveProgress(index) {
  const {stages, rememberDays} = game.progress;
  document.cookie = `${progressCookie}=${stages[index].id}; max-age=${rememberDays * 24 * 60 * 60}; SameSite=Lax`;
}
// 覚えている段階（0始まり）。まだないか、もうない段階なら最初の段階。
function savedProgress() {
  const saved = document.cookie.split('; ').find(cookie => cookie.startsWith(progressCookie + '='));
  return saved ? Math.max(0, stageIndex(saved.slice(progressCookie.length + 1))) : 0;
}

// 表示中の画面が進行度の何番目かを返す（0始まり）。
// クリア画面と隠しの後日談は通話ダイアログの中で進むため、ここではなく call.js が直接番号を指定する。
function progressIndex(phase, { practicalStep = 0, attempts = 0, jobsiteShared = false, jobsiteUnlocked = false } = {}) {
  switch (phase) {
    case 'home':
      return stageIndex('home');
    // 筆記（不合格画面を含む）は、初回の送信の前後、魔法就職のURLを教わったか、魔法就職の鍵を開けたかで進む。
    // 鍵は魔法就職のページを開いて使うと開くので、鍵だけ開いてURLを知らない状態はない。
    case 'written':
    case 'failed':
      return stageIndex(!attempts ? 'written' : jobsiteUnlocked ? 'jobsite2' : jobsiteShared ? 'jobsite1' : 'consult');
    // 合格の中間ページは、実技の第1問と同じ段階として扱う。
    case 'passed':
      return stageIndex('practical1');
    // 実技の不合格は、落ちた問の番号のまま。
    case 'practical':
    case 'retry':
      return stageIndex('practical' + (practicalStep + 1));
    case 'hired':
      return stageIndex('hired');
  }
}
