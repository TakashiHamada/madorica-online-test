// 実行方法: node --test game.test.js
// 原稿・判定・ページの組み立てと、ファイルの過不足を、画面を出さずに確かめる。見た目と操作は人が確かめる。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync, readFileSync, readdirSync } = require('node:fs');
const { Script, runInNewContext } = require('node:vm');
const read = path => readFileSync(__dirname + '/' + path, 'utf8');
const exists = path => existsSync(__dirname + '/' + path);
const indexHtml = read('index.html');

// 画面に触らないファイルだけを、index.html と同じ順に1つにつないで動かす。
const sources = ['sound-settings.js', 'content.js', 'content-hints.js', 'state.js', 'chat-replies.js', 'floorplans.js',
  'plan-parts.js', 'written-plan.js', 'company.js', 'jobsite.js', 'ending.js'].map(read);
// 進行度を覚えるクッキーの代わり。
const fakeDocument = { cookie: '' };
const { game, state, soundSettings, homepage, gradeWritten, chatReplies, smallTalk, topics, questionHints, floorplans,
  writtenPlan, writtenMap, messageSpell, company, jobsitePage, progressIndex, saveProgress, savedProgress, endingPage, afterStoryPage } =
  runInNewContext(sources.join('\n') + '\n({game,state,soundSettings,homepage,gradeWritten,chatReplies,smallTalk,topics,questionHints,floorplans,writtenPlan,writtenMap,messageSpell,company,jobsitePage,progressIndex,saveProgress,savedProgress,endingPage,afterStoryPage})',
    { icon: () => '', URL, document: fakeDocument, location: { href: 'https://example.com/arg/madorica/?debug&start=10' } });

// ---- ファイルの過不足 ----
const loadedFiles = [...indexHtml.matchAll(/(?:href|src)="([\w-]+\.(?:css|js))"/g)].map(([, path]) => path);
const scripts = loadedFiles.filter(path => path.endsWith('.js')).map(read);

test('置いてある css・js は、どれも index.html が1回ずつ読み込む', () => {
  const files = readdirSync(__dirname).filter(name => /\.(css|js)$/.test(name) && name !== 'game.test.js');
  assert.deepEqual(loadedFiles.toSorted(), files.toSorted());
});

test('スクリプトどうしで同じ名前を使っていない', () => {
  // 名前は全ファイルで共有するので、重なると片方のファイルが動かないか、先の関数が黙って置き換わる。
  // 厳格モードのブロックに全部を並べると、const も function も重複が構文エラーになる。
  new Script(`'use strict';{${scripts.join('\n')}}`);
});

test('assets のファイルとアイコンの絵は、使っているものがすべてある', () => {
  const texts = [indexHtml, ...loadedFiles.map(read)].join('\n');
  for (const [path] of texts.matchAll(/assets\/[\w/.-]+\.\w+/g)) assert.ok(exists(path), path);
  const {names} = runInNewContext(read('art.js') + '\niconArt');
  const written = [...texts.matchAll(/data-icon="([a-z-]+)"|\bicon(?:\(|: )'([a-z-]+)'/g)].map(([, html, js]) => html ?? js);
  // 名前を変数で渡しているのは、会社案内の職種と、スタートメニューの魔法（覚える前は錠前）。
  for (const name of [...written, ...company.jobs.map(([symbol]) => symbol), ...Object.keys(game.spells), 'lock'])
    assert.ok(names.includes(name), name);
});

test('アイコンは16角か32角（タスケーテは34角）の整数マスに、人が描いたタスケーテ以外は共通16色で描き、音量の4状態を区別する', () => {
  const art = runInNewContext(read('art.js') + '\niconArt');
  const colors = new Set();
  function draw(name, large, level) {
    const pixels = [];
    function paint(x, y, width, height, color) {
      assert.ok([x, y, width, height].every(Number.isInteger), name);
      assert.ok(x >= 0 && y >= 0 && x + width <= canvas.width && y + height <= canvas.height, name);
      for (let row = y; row < y + height; row++)
        pixels.fill(color, row * canvas.width + x, row * canvas.width + x + width);
    }
    const canvas = {getContext() {
      pixels.length = canvas.width * canvas.height;
      return {
        fillRect(x, y, w, h) {
          if (name !== 'rescue') colors.add(this.fillStyle);
          paint(x, y, w, h, this.fillStyle);
        },
        clearRect(x, y, w, h) { paint(x, y, w, h, null); }
      };
    }};
    art.draw(canvas, name, large, level);
    assert.equal(canvas.width, canvas.height);
    assert.ok((name === 'rescue' ? [34] : [16, 32]).includes(canvas.width) && pixels.some(Boolean), name);
    return pixels;
  }
  for (const name of art.names) draw(name);
  for (const name of ['browser', 'chat', 'lock', 'house', 'hat']) {
    assert.equal(draw(name, false).length, 16 * 16);
    assert.equal(draw(name, true).length, 32 * 32);
  }
  const states = ['muted', 'off', 'low', 'high'].map(level => draw('speaker', false, level).join());
  assert.equal(new Set(states).size, 4);
  assert.ok(colors.size <= 16);
});

// ---- 原稿と判定 ----
test('会社案内の目次・仮画像と、初回受験と受験中のボタン', () => {
  const home = homepage(false);
  const links = [...home.matchAll(/href="#([^"]+)"/g)];
  assert.ok(links.some(([, id]) => id === 'company-exam'));
  for (const [, id] of links) assert.ok(home.includes(`id="${id}"`), id);
  for (const [, path] of home.matchAll(/<img src="([^"]+)"/g)) {
    assert.ok(exists(path), path);
  }
  assert.match(home, /data-action="start">Web試験を受ける/);
  assert.match(homepage(true), /data-action="start">試験に戻る/);
});

test('筆記は問1〜5がすべて4択。初回から正解可能で問5の順番違いは不合格', () => {
  assert.equal(game.questions.length, 5);
  assert.deepEqual(Array.from(game.questions, ([, options]) => options.length), [4,4,4,4,4]);
  // 問５は最後に押した選択肢（廊下）が選ばれた状態で、押した順番の最後の5回が正解の順番なら合格。
  const answers = [4, 3, 4, 1, 2];
  const order = [2, 3, 1, 4, 2];
  assert.deepEqual([...gradeWritten(answers, order)], []);
  assert.deepEqual([...gradeWritten(answers, [1, 4, ...order])], []);
  for (const wrong of [[2], [2,1,3,4,2], order.slice(0,-1), [2,3,1,4,4,2], [...order,3], [3,1,4,2]]) {
    assert.deepEqual([...gradeWritten(answers, wrong)], [5]);
  }
  for (let i = 0; i < answers.length; i++) {
    const wrongChoice = answers[i] === 2 ? 1 : 2;
    assert.deepEqual([...gradeWritten(answers.with(i, wrongChoice), order)], [i+1]);
  }
});

test('グループは魔法文字の名前の4人とあなた。名前を送っても魔法文字の途中とは扱わない', () => {
  const names = Object.values(game.group.members);
  assert.equal(new Set(names).size, 4);
  assert.ok(game.group.title.endsWith('（' + (names.length + 1) + '）'));
  const partialMagic = chatReplies('∴')[0][1];
  for (const [id, name] of Object.entries(game.group.members)) {
    assert.equal(name, name.trim());
    const [reply] = chatReplies(name);
    assert.equal(reply[0], id);
    assert.notEqual(reply[1], partialMagic, name);
  }
});

test('同期4人それぞれに別の顔写真があり、ファイルが存在する', () => {
  const {members, faces} = game.group;
  assert.deepEqual(Object.keys(faces).sort(), Object.keys(members).sort());
  assert.equal(new Set(Object.values(faces)).size, Object.keys(members).length);
  for (const path of Object.values(faces)) assert.ok(exists(path), path);
});

test('初回送信の台本は選択肢が3つと2つで、どれにも返事がある。話し手は全員グループのメンバー', () => {
  const choicePoints = game.opening.filter(line => line.choices);
  assert.deepEqual([...choicePoints.map(({choices}) => choices.length)], [3, 2]);
  for (const {choices} of choicePoints) {
    for (const [label, ...replies] of choices) assert.ok(replies.length > 0, label);
  }
  const lines = game.opening.flatMap(line => line.choices ? line.choices.flatMap(([, ...replies]) => replies) : [line]);
  for (const [speaker] of lines) assert.ok(speaker in game.group.members, speaker);
  // 魔法就職のURLは最初の会話では出さず、問題文を送ったときの jobsiteIntro で出す。
  assert.equal(lines.filter(([, text]) => typeof text !== 'string').length, 0);
  const links = game.jobsiteIntro.filter(([, text]) => typeof text !== 'string');
  assert.deepEqual([...links.map(([, text]) => text.opens)], ['jobsite']);
  for (const [speaker] of game.jobsiteIntro) assert.ok(speaker in game.group.members, speaker);
  assert.match(game.jobsite.url, /^https:\/\/[^/]+\.local\//);
  assert.equal(typeof game.opening.at(-1)[1], 'string');
});

test('問５の選択肢は間取り図の部屋名で、トイレから駐車場への道順で通る部屋が正答の順番になり、中庭は実技最終問の枠と一致する', () => {
  const html = writtenPlan();
  const names = [...html.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map(match => match[1]);
  const options = game.questions.at(-1)[1];
  for (const option of options) assert.ok(names.includes(option), option);
  // 出発点のトイレと行き先の駐車場は問題文で決まっているので、間取り図には書くが選択肢には入れない。
  for (const end of ['トイレ', '駐車場']) {
    assert.ok(names.includes(end), end);
    assert.ok(!options.includes(end), end);
  }
  const route = ['廊下','キッチン','クローゼット','主寝室','廊下'];
  assert.deepEqual(route.map(room => options.indexOf(room) + 1), [...game.sequence]);
  // 問題文（同期が読んでくれる訳）にも、出発点と行き先が書いてある。
  const translation = game.writtenHelp.find(line => Array.isArray(line) && line[1].includes('どの順番'))[1];
  assert.match(translation, /トイレ.*車に乗る/);
  // 途中の部屋と行き先は名前を言わず、用事から考えてもらう。
  for (const room of [...options, '駐車場']) assert.ok(!translation.includes(room), room);
  assert.ok(html.includes(floorplans.areaPath(floorplans.levels.at(-1).courtyard)));
  // 間取り図の家は実技3の白い枠と同じ大きさで、中庭も同じマス。
  const level = floorplans.levels.at(-1);
  assert.deepEqual([writtenMap.length, ...new Set(writtenMap.map(row => row.length))], [level.height, level.width]);
  const garden = writtenMap.flatMap((row, y) => Array.from(row).flatMap((cell, x) => cell === '.' ? [x + ',' + y] : []));
  assert.deepEqual([...garden].sort(), [...level.courtyard].sort());
});

test('問題文全文の返信は番号やキーワードへの返信と区別し、問４で魔法が登場する', () => {
  const spells = [undefined,undefined,undefined,'unlock',undefined];
  // 魔法就職の案内は一度きりなので、先に済ませた状態で返事だけを比べる。
  const {game, chatReplies, messageSpell} = runInNewContext(
    sources.join('\n') + '\nstate.jobsiteIntroduced = true;\n({game,chatReplies,messageSpell})', { icon: () => '' });
  game.questions.forEach(([prompt, options], i) => {
    const full = prompt ?? game.magic.written;
    const replies = chatReplies(full);
    assert.equal(replies, i === 4 ? game.writtenHelp : game.promptReplies[i]);
    assert.equal(chatReplies([full, ...options].join('\n')), replies);
    assert.equal(chatReplies('問 ' + (i+1) + '．\n' + full), replies);
    const names = replies.filter(line => !line.choices).map(([,text]) => messageSpell(text)).filter(Boolean);
    assert.deepEqual([...names], spells[i] ? [spells[i]] : []);
    assert.equal(messageSpell(chatReplies('問' + (i+1))[0][1]), undefined);
  });
  assert.equal(chatReplies(game.questions[2][0])[0][1], '４番の選択肢ヤバいだろ');
});

test('魔法就職のURLは、問２か問４の問題文を初めて送ったときに一度だけ、返事のあとに出る。問１は社長挨拶へ誘導する', () => {
  for (const first of [1, 3]) {
    const {game, chatReplies} = runInNewContext(sources.join('\n') + '\n({game,chatReplies})', { icon: () => '' });
    // 問１・問３・問５の問題文や問題番号では出ない。
    assert.equal(chatReplies(game.magic.written), game.writtenHelp);
    for (const i of [0, 2]) assert.equal(chatReplies(game.questions[i][0]), game.promptReplies[i]);
    assert.ok(game.promptReplies[0].some(([, text]) => text.includes('ホームページ')));
    assert.equal(chatReplies('問' + (first + 1)).length, 1);
    const replies = chatReplies(game.questions[first][0]);
    assert.deepEqual([...replies], [...game.promptReplies[first], ...game.jobsiteIntro]);
    game.questions.slice(0, -1).forEach(([prompt], i) => assert.equal(chatReplies(prompt), game.promptReplies[i]));
  }
});

test('魔法就職の投稿は4件。鍵が開くまで2件だけが見え、非公開の2件は題名も本文も出ない。記事を貼ると進行に合う案内が返る', () => {
  const {game, state, jobsitePage, lockedNotice, chatReplies, messageSpell} = runInNewContext(
    sources.join('\n') + '\n({game,state,jobsitePage,lockedNotice,chatReplies,messageSpell})', { icon: () => '' });
  const {voices, help} = game.jobsite;
  const open = voices.filter(({hidden}) => !hidden), hidden = voices.filter(({hidden}) => hidden);
  // 公開の2件は問２、非公開の2件は問４の手がかり。
  assert.deepEqual([...open.map(({question}) => question)], [2, 2]);
  assert.deepEqual([...hidden.map(({question}) => question)], [4, 4]);
  const count = html => html.match(/<article /g).length;
  const reply = text => chatReplies(text)[0][1];

  const initial = jobsitePage();
  assert.match(initial, /魔法就職/);
  assert.match(initial, /aria-current="page">口コミ/);
  assert.equal(initial.match(/disabled/g).length, 3);
  assert.equal(count(initial), 2);
  assert.ok(lockedNotice().includes('2件') && initial.includes(lockedNotice()));
  for (const {title, text} of open) assert.ok(initial.includes(title) && initial.includes(text));
  for (const {category, author, title, text} of hidden)
    for (const part of [category, author, title, text]) assert.ok(!initial.includes(part), part);
  assert.equal(reply(lockedNotice()), help.unlock);
  assert.equal(messageSpell(help.unlock), undefined);

  // カギアケールを覚えただけでは開かない。魔法就職のページで使うよう案内する。
  state.learnedSpells.add('unlock');
  assert.equal(jobsitePage(), initial);
  assert.equal(reply(lockedNotice()), help.cast);

  state.jobsiteUnlocked = true;
  const unlocked = jobsitePage();
  assert.equal(count(unlocked), 4);
  assert.ok(!unlocked.includes('🔒') && !unlocked.includes(lockedNotice()) && !unlocked.includes('revealing'));
  for (const {title, text} of voices) assert.ok(unlocked.includes(title) && unlocked.includes(text));
  // 鍵を開けた瞬間だけ、増えた2件を時間差でふわっと出す。
  assert.equal(jobsitePage({reveal: true}).match(/class="voice revealing"/g).length, 2);
  assert.equal(reply(lockedNotice()), help.opened);

  // 題名や本文を貼ると、参考になる問だけを教える。
  for (const {title, text, question} of voices)
    for (const part of [title, text]) assert.ok(reply(part).includes('筆記の問' + '０１２３４５'[question] + 'の'), part);
  assert.ok(reply(voices.map(({text}) => text).join('\n')).includes('問２・問４'));
  assert.match(reply(game.magic.written.slice(0, -3)), /途中で切れてる/);
});

test('筆記の答えの手がかりは決めた場所にだけあり、ほかの場所には出てこない', () => {
  const text = lines => lines.filter(line => !line.choices).map(([, line]) => line).filter(line => typeof line === 'string').join('\n');
  const voices = number => game.jobsite.voices.filter(({question}) => question === number).map(({title, text}) => title + text);
  const chat = [game.opening, ...game.promptReplies, game.jobsiteIntro, game.writtenHelp].map(text);
  // 番号や言葉、話題への返事も含めた、同期の台詞のすべて。
  const allChat = [...chat, ...[...smallTalk, ...topics, ...questionHints].map(([, , line]) => line)].join('\n');
  const home = homepage(false);
  const site = game.jobsite.voices.map(({title, text}) => title + text).join('\n');
  const places = {home, chat: allChat, site};
  // [手がかりの言葉, 書いてよい場所]
  for (const [clue, owner] of [
    [/お返事いただければ|ご自分のお考え/, 'home'],
    [/出口のドアが壁|会社に泊まる|会社から(は)?出られない|慌てなくていい/, 'site'],
    [/４番の選択肢|絶対これ|給料を減らし/, 'chat'],
    [/いきなり現場|魔法でなんとか|現場に行く|呪文で.*退治/, 'site']
  ]) for (const [place, contents] of Object.entries(places)) assert.equal(clue.test(contents), place === owner, clue + ' / ' + place);
  // 問２と問４は、手がかりを2件に分けてある。片方の投稿に両方は書かない。
  for (const [number, first, second] of [[2, /出口/, /慌てなくていい/], [4, /現場/, /魔法でなんとか/]]) {
    const [a, b] = voices(number);
    assert.ok(first.test(a) && !second.test(a), a);
    assert.ok(second.test(b) && !first.test(b), b);
  }
});

test('魔法は３つで、どれにも効果説明がある。魔法文字を訳す魔法はない', () => {
  assert.deepEqual(Object.keys(game.spells), ['unlock', 'expand', 'rescue']);
  for (const [id, {name, effect}] of Object.entries(game.spells)) assert.ok(name && effect, id);
});

test('スタートメニューから使う演出は３つの魔法すべてにあり、変化は演出の途中で起きる', () => {
  for (const [id, {type, summary, changeAt, duration}] of Object.entries(game.spells)) {
    assert.ok(type, id);
    assert.ok(summary, id);
    assert.ok(changeAt > 0 && changeAt < duration, id);
    assert.ok(soundSettings.spellChangeSounds[id], id);
  }
  // 魔法就職で錠前が外れて爆発する演出は、演出の層が消える前に終わる。
  const {changeAt, duration, lockPop, lockBlast, revealDuration} = game.spells.unlock;
  assert.ok(lockPop > 0 && lockBlast > 0 && changeAt + lockPop + lockBlast <= duration);
  assert.ok(revealDuration > 0);
  for (const key of ['heading', 'unknown', 'noEffect']) assert.ok(game.startMenu[key], key);
});

test('魔法を使った瞬間は Unity 版と同じく、魔法陣と画面枠を出し、魔法の種類と名前を見せてから魔法ごとの演出に移る', () => {
  const {fadeIn, titleDuration, veilFadeOut, circleFadeOut} = game.spellCastIntro;
  for (const ms of [fadeIn, veilFadeOut, circleFadeOut]) assert.ok(ms >= 0);
  assert.ok(titleDuration > fadeIn);
  const css = read('spell-cast.css');
  const images = [...css.matchAll(/url\("([^"]+)"\)/g)].map(([, path]) => path);
  assert.deepEqual(images.sort(), ['assets/magic/circle.webp', 'assets/magic/frame.webp']);
  for (const path of images) assert.ok(exists(path), path);
  const script = read('spell-cast.js');
  for (const path of images) assert.ok(script.includes(`'${path}'`), path + ' を先に読み込む');
  // iPhone などの「視差効果を減らす」設定でも、魔法陣と名前は隠さず、魔法陣の回転も止めない。
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion:reduce)'));
  assert.doesNotMatch(reduced, /\.cast-(circle|title|border|veil)[^{}]*\{[^}]*(display:none|opacity:0)/);
  assert.doesNotMatch(reduced, /\.cast-circle[^{}]*\{[^}]*animation/);
});

test('効果音と曲の音源はすべて assets/sounds にあり、音量は0（鳴らない）〜1（最大）。魔法を唱える音は Unity 版の魔法成功音', () => {
  const {sounds, spellChangeSounds, masterVolume, musicFadeOut} = soundSettings;
  for (const [name, {file, volume}] of [...Object.entries(sounds), ...Object.entries(spellChangeSounds)]) {
    if (file === null) continue;
    assert.match(file, /^assets\/sounds\/.+\.mp3$/, name);
    assert.ok(exists(file), file);
    assert.ok(volume >= 0 && volume <= 1, name);
  }
  assert.equal(sounds.spellCast.file, 'assets/sounds/magic_cast.mp3');
  // 不合格の音は筆記・実技で共通（Unity 版のゲームオーバーの笑い声）。
  assert.equal(sounds.writtenFailed.file, sounds.practicalFailed.file);
  assert.equal(sounds.practicalFailed.file, 'assets/sounds/game_over_laugh.mp3');
  // 筆記の合格と実技の正解の音も共通（決定音）。
  assert.equal(sounds.writtenPassed.file, sounds.puzzleNext.file);
  assert.ok(masterVolume >= 0 && masterVolume <= 1 && musicFadeOut > 0);
});

test('タスクバーの音量の最初の状態は0〜1で、音量ウィンドウはタスクバーの中にあり、音の設定と音を鳴らす仕組みの後に読み込む', () => {
  const {initialVolume, initialMuted} = soundSettings.volumeControl;
  assert.ok(initialVolume >= 0 && initialVolume <= 1);
  assert.equal(typeof initialMuted, 'boolean');
  assert.ok(soundSettings.sounds.volumePreview.file);
  const osbar = indexHtml.slice(indexHtml.indexOf('id="osbar"'), indexHtml.indexOf('</header>'));
  for (const id of ['volume-button', 'volume-window', 'volume-notice']) assert.ok(osbar.includes(`id="${id}"`), id);
  for (const needed of ['sound-settings.js', 'sound.js']) assert.ok(indexHtml.indexOf(`src="${needed}"`) < indexHtml.indexOf('src="volume-control.js"'), needed);
});

test('ブラウザのタブは進行順に4つ並び、最初はマドリカ不動産だけが出ている', () => {
  const tabs = [...indexHtml.matchAll(/<button class="tab"[^>]*data-tab="(\w+)"[^>]*>/g)];
  assert.deepEqual(tabs.map(([, id]) => id), ['madorica', 'written', 'jobsite', 'practical']);
  assert.deepEqual(tabs.map(([tag]) => / hidden>$/.test(tag)), [false, true, true, true]);
});

test('友達4人と100パターンの会話。各パターンの先頭の語に対応する', () => {
  const patterns = [...smallTalk, ...topics, ...questionHints];
  assert.equal(patterns.length, 100);
  assert.equal(new Set(patterns.map(([,name]) => name)).size, 4);
  for (const [, name] of patterns) assert.ok(name in game.group.members, name);
  for (const [words, name, text] of patterns) {
    assert.deepEqual([...chatReplies(words.split('|')[0] + '！')[0]], [name, text], words);
  }
  for (const [i, word] of ['心構え', '後輩', '風邪', '事故物件'].entries()) {
    const text = questionHints[i][2];
    assert.equal(chatReplies(word + 'の意味を教えて')[0][1], text);
    assert.equal(chatReplies('第' + (i+1) + '問')[0][1], text);
  }
  assert.equal(chatReplies('問５')[0][1], questionHints[4][2]);
});

// メッセージのウィンドウを、画面の代わりの空の部品と、手で進める時計で動かす。
function chatWindowOnFakeClock() {
  let now = 0;
  const timers = [];
  const received = [];
  const elements = {};
  const element = () => ({
    dataset: {}, classList: {add() {}}, elements: [], append() {}, setAttribute() {}, focus() {},
    replaceChildren(...children) { this.children = children; }
  });
  const $ = selector => elements[selector] ??= element();
  const spellDialog = {open: false, addEventListener(type, callback) { this.onceClosed = callback; }};
  const context = {
    $, spellDialog, icon: () => '', URL, location: {href: 'https://example.com/'},
    create: (tag, props) => Object.assign(element(), props),
    document: {querySelectorAll: () => []}, mobile: {matches: false},
    enableAudio() {}, bringForward() {}, updateWrittenProgress() {},
    playSound(id) { if (id === 'messageReceive') received.push(now); },
    performance: {now: () => now},
    setTimeout: (callback, delay) => timers.push({at: now + delay, callback})
  };
  runInNewContext([...sources, read('chat-window.js')].join('\n'), context);
  return {
    received, spellDialog,
    choices: () => $('.choices').hidden === false ? $('.choices').children : [],
    send(message) {
      $('#chatinput').value = message;
      $('#chatform').onsubmit({preventDefault() {}});
    },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = timers.filter(({at}) => at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        timers.splice(timers.indexOf(next), 1);
        now = next.at;
        next.callback();
      }
      now = end;
    }
  };
}

test('同期の発言は、選択肢の有無や続けて送ったかによらず、いつも同じ間隔で届く', () => {
  const {reply, conversation} = game.timing;
  const gaps = times => times.slice(1).map((time, i) => time - times[i]);
  const steady = count => Array(count - 1).fill(conversation);

  // 選択肢のない返事（問１の問題文）と、ある返事（問５の全文。最初の選択肢まで）
  for (const message of [game.questions[0][0], game.magic.written]) {
    const chat = chatWindowOnFakeClock();
    chat.send(message);
    chat.advance(60000);
    assert.equal(chat.received[0], reply);
    assert.ok(chat.received.length > 1);
    assert.deepEqual(gaps(chat.received), steady(chat.received.length));
  }

  // 返事の途中や直後に続けて送っても、詰まらず重ならない
  const busy = chatWindowOnFakeClock();
  busy.send(game.questions[0][0]);
  busy.advance(100);
  busy.send('こんにちは');
  busy.advance(reply + conversation * 4 - 90);
  assert.equal(busy.received.length, 5);
  busy.send('こんにちは');
  busy.advance(60000);
  assert.deepEqual(gaps(busy.received), steady(6));

  // 選択肢をすぐに選んでも詰まらない
  const quick = chatWindowOnFakeClock();
  quick.send(game.magic.written);
  while (!quick.choices().length) quick.advance(10);
  quick.choices()[0].onclick();
  quick.advance(60000);
  assert.deepEqual(gaps(quick.received), steady(quick.received.length));

  // 習得のダイアログを読んでいる間は止まり、閉じてから1通ずつ届く
  const reading = chatWindowOnFakeClock();
  reading.send(game.questions[0][0]);
  reading.advance(reply);
  reading.spellDialog.open = true;
  reading.advance(10000);
  assert.equal(reading.received.length, 1);
  reading.spellDialog.open = false;
  reading.spellDialog.onceClosed();
  reading.advance(60000);
  assert.equal(reading.received[1], reply + 10000 + conversation);
  assert.deepEqual(gaps(reading.received.slice(1)), steady(3));
});

test('筆記と実技の魔法文章を区別して、同期が全文を読む。読むのに魔法は使わない', () => {
  const reply = chatReplies(game.magic.written.replaceAll(' ', '\n'));
  assert.ok(reply.every(line => line.choices || messageSpell(line[1]) === undefined));
  assert.equal(reply[3][1], '“トイレを出たら、朝ごはんを作って、服を選んで、目覚まし時計を止めて、車に乗る。どの順番？”');
  for (const [device, text] of [['wheel', 'ホイールで拡大縮小'], ['pinch', 'ピンチで拡大縮小']]) {
    const [spell] = game.magic.zoom[device];
    const replies = chatReplies('これ読める？ ' + spell);
    assert.ok(replies[0][1].includes(text));
    assert.equal(replies.length, 2);
  }
  assert.notEqual(chatReplies(game.magic.written.slice(0, -2))[0][1], reply[0][1]);
});

test('問５の会話は２回の返信を待ち、答え（道順や選ぶ順番）はメッセージでは教えない', () => {
  const script = chatReplies('問５．　' + game.magic.written);
  const prompts = [];
  script.forEach((line, i) => {
    if (line.choices) {
      assert.equal(line.choices.length, 1);
      prompts.push([i, line.choices[0][0]]);
    } else {
      assert.ok(line[0] in game.group.members);
      assert.ok(!line[1].includes('→'), line[1]);
      // 問題文の訳（“…”）は行き先の部屋名を含むので、それ以外の台詞で道順に触れていないかを見る。
      if (!line[1].startsWith('“')) assert.ok(!/間取り図|トイレから|駐車場/.test(line[1]), line[1]);
    }
  });
  assert.deepEqual(prompts, [
    [7, 'でも、どれか１つしか選べないよ？'],
    [10, 'どういうこと？']
  ]);
  assert.ok(!script.at(-1).choices);
  // 答えに近い内容はヒントで出す。
  const hints = game.hints.stages.jobsite2.join('\n');
  assert.match(hints, /問題の中には、間取り図がある/);
  assert.match(hints, /トイレから駐車場まで.*道を辿/);
  // 問題文の意味は、同期が読んでくれた文と同じものを出す。
  assert.ok(hints.includes('「' + script.find(line => line[1]?.startsWith('“'))[1].slice(1, -1) + '」'));
});

const solutions = [
  {A:[0,0], C:[2,0], G:[0,2], E:[2,2]},
  {A:[0,0], B:[2,0], C:[5,0], D:[7,1], E:[3,1], F:[6,3], G:[1,3], H:[2,2]},
  {A:[0,0], B:[4,0], C:[7,0], G:[0,3], H:[7,3], D:[0,6], E:[4,9], F:[7,6]}
];
const {levels, solved, connected, fits, blockedCells, snapPosition, releasePosition, settings} = floorplans;

test('実技3問とも全パーツを配置でき、外に通じる玄関が1つ。欠落や重なりは不合格', () => {
  assert.equal(levels.length, 3);

  levels.forEach((level, index) => {
    const placed = new Map();
    for (const id of settings.order) {
      if (!level.plans[id]) continue;
      const position = solutions[index][id];
      assert.ok(fits(level, placed, id, ...position), '実技' + (index+1) + ' ' + id);
      placed.set(id, position);
    }
    assert.ok(solved(level, placed), '実技' + (index+1));
    const edges = Object.values(level.plans).flatMap(plan => plan.edges);
    assert.equal(edges.filter(edge => edge.type === 'entry').length, 1);
    placed.delete('G');
    assert.ok(!solved(level, placed));
    placed.set('G', [0,0]);
    assert.ok(!solved(level, placed));
  });
});
test('落とした位置が少しずれても、許容範囲内なら置ける一番近いマスへ吸着する', () => {
  const level = levels[0];
  const placed = new Map([['A', [0,0]]]);
  // 四捨五入した先 (1,0) は居間と重なるが、許容範囲内の (2,0) へはめ込む。
  assert.deepEqual([...snapPosition(level, placed, 'C', 2 - settings.snapRadius + 0.05, 0.2)], [2,0]);
  assert.deepEqual([...snapPosition(level, new Map(), 'C', 2.3, -0.4)], [2,0]);
  // 許容範囲より遠い、または近くに置ける場所が無いときは置かない。
  assert.equal(snapPosition(level, placed, 'C', 2 - settings.snapRadius - 0.05, 0), null);
  assert.equal(snapPosition(level, placed, 'C', 0, 0), null);
});
test('置けないときは、ほかのパーツと重なるマスと枠の外のマスだけが、ぶつかっているマスになる', () => {
  // 実技2で書斎を1マス下に置くと、子ども部屋の正しい場所が2マスふさがる。
  const placed = new Map(Object.entries(solutions[1]));
  placed.delete('F');
  assert.equal(blockedCells(levels[1], placed, 'F', 6, 3).length, 0);
  placed.set('D', [7,2]);
  assert.equal(snapPosition(levels[1], placed, 'F', 6, 3), null);
  const cells = Array.from(blockedCells(levels[1], placed, 'F', 6, 3), cell => [...cell]);
  assert.equal(cells.length, 2);
  // 枠の外（右へ1マスはみ出す）も数える。
  assert.deepEqual(Array.from(blockedCells(levels[0], new Map(), 'C', 3, 0), cell => [...cell]), [[1,0], [1,1]]);
});
test('実技1は枠に収まってもドアが合わなければ不合格', () => {
  const first = new Map(Object.entries(solutions[0]));
  first.set('C', [0,0]).set('A', [2,0]);
  assert.ok(!solved(levels[0], first));
  assert.ok(!connected(levels[0], first));
});
test('家具を置く壁の指定は、扉の無い2マス続きの壁を指している', () => {
  const walls = levels.flatMap(level => Object.values(level.plans)).filter(plan => plan.furnitureWall);
  assert.deepEqual(Array.from(walls, plan => plan.name), ['居間', '寝室', '子ども部屋']);
  for (const {name, edges, furnitureWall: {x, y, side}} of walls) {
    const next = side === 'N' || side === 'S' ? [x+1, y] : [x, y+1];
    for (const [cellX, cellY] of [[x, y], next]) {
      assert.ok(edges.some(edge => edge.x === cellX && edge.y === cellY && edge.side === side && edge.type === 'wall'), name);
    }
  }
});
// 扉を見ずに、全パーツが枠に収まる並べ方をすべて挙げる。空いている左上のマスから順に、そこを埋めるパーツを試す。
function arrangements(level) {
  const cells = Array.from(level.occupied, cell => cell.split(',').map(Number)).sort(([ax, ay], [bx, by]) => ay - by || ax - bx);
  const found = [];
  (function fill(placed) {
    const taken = new Set([...placed].flatMap(([id, [left, top]]) => Array.from(level.plans[id].cells, ([x, y]) => [left+x, top+y].join())));
    const empty = cells.find(cell => !taken.has(cell.join()));
    if (!empty) return found.push(Object.fromEntries(placed));
    for (const [id, plan] of Object.entries(level.plans)) {
      if (placed.has(id)) continue;
      for (const [x, y] of plan.cells) {
        const position = [empty[0]-x, empty[1]-y];
        if (fits(level, placed, id, ...position)) fill(new Map(placed).set(id, position));
      }
    }
  })(new Map());
  return found;
}
test('実技2は8枚とも違う形で、扉を見なくても枠に収まる並べ方が1通りしかない', () => {
  const shapes = Object.values(levels[1].plans).map(plan => Array.from(plan.cells, cell => cell.join()).sort().join(' '));
  assert.equal(new Set(shapes).size, 8);
  assert.deepEqual(arrangements(levels[1]), [solutions[1]]);
  // 数え方の確かめ。実技1は同じ正方形が4枚なので、並べ方は 4! 通り。
  assert.equal(arrangements(levels[0]).length, 24);
});
test('実技3だけ黒い中庭よりパーツが多く、外枠に全パーツが収まる', () => {
  // 等倍では白が盤面の外まで続き、少し縮小し続けてから外枠が見える。
  const revealZoom = floorplans.revealZoom(levels[2]);
  assert.ok(settings.minZoom < revealZoom && revealZoom < settings.revealFill);
  assert.deepEqual(Array.from(levels, level => level.courtyard.size), [0,0,39]);
  assert.equal(levels[2].occupied.size, 82);
  assert.equal(levels[2].allCells.size, 121);
});

test('進行度は全11段階。筆記は初回送信・URLの案内・魔法就職の鍵を開けたかで進み、実技の各問もそれぞれ順番どおりの番号に対応する', () => {
  const {stages} = game.progress;
  const at = id => stages.findIndex(stage => stage.id === id);
  assert.equal(stages.length, 11);
  assert.equal(game.progress.debug, false, '?debug なしでデバッグメニューを常に出す設定は公開時に切っておく');
  assert.equal(new Set(stages.map(({id}) => id)).size, stages.length);
  for (const {id, label, note, spells = []} of stages) {
    assert.ok(label && note, id);
    for (const spell of spells) assert.ok(spell in game.spells, id + ':' + spell);
  }
  assert.deepEqual([...stages.map(({id}) => id)], ['home', 'written', 'consult', 'jobsite1', 'jobsite2',
    'practical1', 'practical2', 'practical3', 'hired', 'ending', 'epilogue']);
  assert.equal(progressIndex('home'), 0);
  for (const phase of ['written', 'failed']) {
    assert.equal(progressIndex(phase), at('written'));
    assert.equal(progressIndex(phase, {attempts: 1}), at('consult'));
    // 魔法就職のURLを教わると口コミを読む段階、魔法就職でカギアケールを使って鍵を開けると続きを読む段階へ進む。
    assert.equal(progressIndex(phase, {attempts: 1, jobsiteShared: true}), at('jobsite1'));
    assert.equal(progressIndex(phase, {attempts: 2, jobsiteShared: true}), at('jobsite1'));
    assert.equal(progressIndex(phase, {attempts: 1, jobsiteShared: true, jobsiteUnlocked: true}), at('jobsite2'));
  }
  const practical = floorplans.levels.map((_, practicalStep) => progressIndex('practical', {practicalStep}));
  assert.deepEqual([...practical], [at('practical1'), at('practical2'), at('practical3')]);
  floorplans.levels.forEach((_, practicalStep) => assert.equal(progressIndex('retry', {practicalStep}), practical[practicalStep]));
  // Web試験合格の中間ページは実技の第1問と同じ段階。
  assert.equal(progressIndex('passed', {attempts: 1, jobsiteUnlocked: true}), at('practical1'));
  assert.equal(progressIndex('hired', {attempts: 1, jobsiteUnlocked: true}), at('hired'));
  // 途中開始の状態は、その段階の番号と食い違わない（jobsite1 以降はURLも案内済み、jobsite2 以降は鍵も開いた状態で始まる）。
  for (const id of ['jobsite1', 'jobsite2'])
    assert.equal(progressIndex('written', {attempts: 1, jobsiteShared: true, jobsiteUnlocked: at(id) >= at('jobsite2')}), at(id));
  // 鍵を開けるにはカギアケールが要るので、jobsite2 以降の途中開始では覚えている。
  for (const {id, spells = []} of stages.slice(at('jobsite2'))) assert.ok(spells.includes('unlock'), id);
  // トビダースは実技の最終問題で覚えるので、それより前の段階では覚えていない。
  for (const {id, spells = []} of stages.slice(0, at('hired'))) assert.ok(!spells.includes('expand'), id);
});

test('進んだ段階をクッキーに覚え、開き直したときに同じ段階を読み戻す', () => {
  const {stages, rememberDays} = game.progress;
  stages.forEach(({id}, index) => {
    saveProgress(index);
    const [pair, ...attributes] = fakeDocument.cookie.split('; ');
    assert.ok(attributes.includes('max-age=' + rememberDays * 86400), 'ブラウザーを閉じても残る');
    // ブラウザーは属性を除き、ほかのクッキーと並べて返す。
    for (const cookie of [pair, 'a=1; ' + pair, pair + '; b=2']) {
      fakeDocument.cookie = cookie;
      assert.equal(savedProgress(), index, id);
    }
  });
  // まだ覚えていないとき、もうない段階、名前の似たほかのクッキーは、最初の段階として扱う。
  for (const cookie of ['', 'a=1', 'madorica-progress=', 'madorica-progress=gone', 'x-madorica-progress=ending']) {
    fakeDocument.cookie = cookie;
    assert.equal(savedProgress(), 0, cookie);
  }
  assert.ok(game.resume.heading && game.resume.continueLabel);
});

test('最初から使える魔法はタスケーテだけで、同期の台詞に出てきても覚えるボタンにはならない', () => {
  assert.deepEqual([...state.learnedSpells], ['rescue']);
  const line = game.promptReplies[1].map(([, text]) => text).find(text => text.includes(game.spells.rescue.name));
  assert.ok(line);
  assert.equal(messageSpell(line), undefined);
});

test('実技の最終問題の右下の魔法文字を送るとトビダースの名前が返事に出る', () => {
  const teaches = (lines, id) => lines.some(([sender, text]) => sender in game.group.members && messageSpell(text) === id);
  const replies = chatReplies('これ読める？\n' + game.magic.expand[0].replaceAll(' ', '\n'));
  assert.ok(teaches(replies, 'expand'));
  assert.ok(replies[0][1].includes(game.magic.expand[1]));
  // 途中までしか送らなかったときは、全文を送るよう案内する。
  assert.ok(!teaches(chatReplies(game.magic.expand[0].slice(0, -3)), 'expand'));
  // トビダースは実技の最終問題の魔法文字への返事でしか出ない。
  const scripted = [...game.opening.flatMap(line => line.choices ? line.choices.flatMap(([, ...replies]) => replies) : [line]),
    ...game.promptReplies.flat(), ...game.writtenHelp, ...game.jobsiteIntro];
  assert.ok(!scripted.some(line => !line.choices && typeof line[1] === 'string' && teaches([line], 'expand')));
  const normalize = text => text.replace(/\s/g, '');
  for (const other of [game.magic.written, ...Object.values(game.magic.zoom).map(([magic]) => magic)])
    assert.ok(!normalize(other).includes(normalize(game.magic.expand[0])) && !normalize(game.magic.expand[0]).includes(normalize(other)));
});

test('ヒントは進行度の全段階にあり、2段以上で最後が答え。筆記の答えは正答と問５の順番に合う', () => {
  const {stages} = game.progress;
  const {hints} = game;
  assert.deepEqual([...Object.keys(hints.stages).sort()], [...stages.map(({id}) => id).sort()]);
  for (const [id, steps] of Object.entries(hints.stages)) {
    assert.ok(steps.length >= 2, id);
    for (const text of steps) assert.ok(typeof text === 'string' && text.trim(), id);
  }
  for (const label of ['stepHeading', 'answerHeading', 'more', 'toAnswer']) assert.ok(hints[label], label);
  // メッセージでは同期の名前が魔法文字で出るので、ヒントでは誰かを名前（呼び名・魔法文字）で指さず「同期」と書く。
  for (const [id, steps] of Object.entries(hints.stages)) {
    for (const [nickname, magicName] of Object.entries(game.group.members)) {
      assert.ok(!steps.some(text => text.includes(nickname) || text.includes(magicName)), id + '：' + nickname);
    }
  }
  // マドリンがしゃべっている体なので、ため口でそろえる。ただし「」の中（ボタンや同期の台詞の引用）は除く。
  for (const [id, steps] of Object.entries(hints.stages)) {
    for (const text of steps) assert.doesNotMatch(text.replace(/「[^」]*」/g, ''), /です|ます|ません|ました|ましょう|ください/, id);
  }
  const answer = hints.stages.jobsite2.at(-1);
  const digit = n => '０１２３４５６７８９'[n];
  game.questions.slice(0, -1).forEach(([, options, correct], i) => {
    assert.ok(answer.includes('問' + digit(i + 1) + '：' + digit(correct) + '「' + options[correct - 1] + '」'), '問' + (i + 1));
  });
  assert.ok(answer.includes(game.sequence.map(digit).join('→')));
});

test('社長の電話は台詞が2〜3行ずつあり、フェードアウトと着信の振動の時間が決まっている', () => {
  const {call} = game;
  for (const line of [...call.questions.map(({text}) => text), call.farewell]) {
    const rows = line.split('\n').length;
    assert.ok(rows >= 2 && rows <= 3, line);
  }
  for (const {text, choices} of call.questions) assert.ok(choices.length >= 2 && new Set(choices).size === choices.length, text);
  const {shake, pause, angle, swings} = call.ring;
  for (const value of [call.fadeOut, call.darkBeforeRing, call.goodbye, call.hangUpFade, shake, pause, angle, swings])
    assert.ok(Number.isFinite(value) && value > 0);
});

test('クリア画面は物語・Xへの投稿・Switch 2版の案内を1枚に並べ、隠しの後日談はXへの投稿だけでストアの案内はない', () => {
  const ending = endingPage();
  const after = afterStoryPage();
  // 物語には、文（文字列）と挿絵（{image, alt}）が混ざる。
  const texts = lines => lines.filter(line => typeof line === 'string');
  const pictures = lines => lines.filter(line => typeof line !== 'string');
  for (const line of texts(game.ending.story)) assert.ok(ending.includes(line), line);
  for (const line of texts(game.afterStory.story)) assert.ok(after.includes(line), line);
  const {afterwordPicture, story, promotion} = game.ending;
  const endingPictures = [...pictures(story), afterwordPicture, ...pictures(promotion.paragraphs), promotion.keyVisual];
  for (const [page, list] of [[ending, endingPictures], [after, pictures(game.afterStory.story)]]) {
    assert.ok(list.length > 0);
    assert.equal(page.match(/<img /g).length, list.length);
    for (const {image, alt} of list) {
      assert.ok(page.includes(`src="${image}"`), image);
      assert.ok(alt, image + ' の代替テキスト');
    }
  }
  const shareTexts = html => [...html.matchAll(/href="(https:\/\/twitter\.com\/intent\/tweet[^"]+)"/g)]
    .map(([, href]) => new URL(href.replaceAll('&amp;', '&')).searchParams);
  const [endingShare] = shareTexts(ending);
  const [afterShare] = shareTexts(after);
  // 本文の下に、ストア、共有ページの順でURLが並ぶ。どこで開いていても、本番の公開先のURLを使う。
  for (const [posted, {text, page}] of [[endingShare, game.ending.share], [afterShare, game.afterStory.share]])
    assert.equal(posted.get('text'), `${text}\n${promotion.storeUrl}\nhttps://gift10.net/arg/madorica-online-test/${page}`);
  // 2通は別の内容で、後日談への行き方（タスケーテ）は書かない。解き明かす謎のない物語なので「真相」とも書かない。
  assert.notEqual(endingShare.get('text'), afterShare.get('text'));
  for (const share of [endingShare, afterShare])
    for (const word of ['真相', game.spells.rescue.name]) assert.ok(!share.get('text').includes(word), word);
  for (const share of [endingShare, afterShare]) {
    // Xの数え方：URLは長さによらず23、半角は1、全角は2で、合計280まで。
    const counted = share.get('text').replace(/https:\S+/g, 'x'.repeat(23));
    const length = [...counted].reduce((sum, letter) => sum + (letter.codePointAt(0) < 0x1100 ? 1 : 2), 0);
    assert.ok(length <= 280, `Xの上限を超えている（${length}）`);
    for (const tag of ['#WebARG', '#マドリカ不動産', '#NintendoSwitch2']) assert.ok(share.get('text').includes(tag), tag);
  }
  // クリア画面のXへの投稿は、物語の最後の文と結びの間に置く。
  const shareAt = ending.indexOf('share-button');
  const {portal} = game.ending;
  const portalAt = ending.indexOf(`href="${portal.url}"`);
  assert.ok(shareAt > ending.indexOf(game.ending.story.at(-1)) && shareAt < portalAt);
  assert.ok(portalAt < ending.indexOf(portal.description) && ending.indexOf(portal.description) < ending.indexOf('ending-close'));
  assert.ok(ending.includes(portal.label));
  assert.ok(!after.includes(portal.url) && !after.includes(portal.description));
  // キービジュアルは、ストアのボタンの下に置く。
  assert.ok(ending.indexOf(promotion.keyVisual.image) > ending.indexOf('store-button'));
  // 「最初から遊ぶ」は、どちらのページでも一番下に1つだけ置く。
  for (const page of [ending, after]) {
    assert.equal(page.split('class="restart-button"').length, 2);
    assert.ok(page.lastIndexOf('</section>') < page.indexOf('restart-button'));
    assert.ok(page.includes(game.restartLabel));
  }
  // 制作クレジットはクリア画面だけに、注記と「最初から遊ぶ」の間に置く。
  const creditsAt = ending.indexOf('class="ending-credits"');
  assert.ok(ending.indexOf('ending-fiction') < creditsAt && creditsAt < ending.indexOf('restart-button'));
  for (const {role, name} of game.ending.credits.roles) assert.ok(ending.includes(`<dt>${role}</dt><dd>${name}</dd>`), role);
  assert.ok(!after.includes('ending-credits'));
  assert.ok(ending.includes(game.ending.promotion.storeUrl));
  assert.ok(ending.includes('みんなで探せ！'));
  assert.ok(!after.includes('store-button'));
});

test('SNSに出す画像は、トップページとXへの投稿に添える2つの共有ページで別々で、どれもファイルがある', () => {
  const images = [['index.html', ''], ...[game.ending.share, game.afterStory.share].map(({page}) => [page, page])].map(([path, url]) => {
    const html = read(path);
    const content = name => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`))?.[1];
    assert.equal(content('og:url'), game.siteUrl + url, path);
    assert.equal(content('twitter:card'), 'summary_large_image', path);
    const image = content('og:image');
    assert.ok(image.startsWith(game.siteUrl), image);
    assert.ok(exists(image.slice(game.siteUrl.length).replace(/\?.*/, '')), image);
    return image;
  });
  assert.equal(new Set(images).size, images.length);
});

test('嵌る影が見えていれば、離す瞬間に座標がぶれてもその位置に嵌る', () => {
  const visible = {position:[2,0], hiddenAt:null}, hidden = {position:[2,0], hiddenAt:1000};
  const blurred = {x:2 - settings.snapRadius - 0.1, y:0, position:null};
  const {releaseGrace, releaseRadius} = settings;
  assert.deepEqual(releasePosition(visible, blurred, 9000), [2,0]);
  assert.deepEqual(releasePosition(hidden, blurred, 1000 + releaseGrace), [2,0]);
  // 影が消えてから時間が経つか、離れた場所まで運んだら嵌めない。
  assert.equal(releasePosition(hidden, blurred, 1001 + releaseGrace), null);
  assert.equal(releasePosition(hidden, {x:2 - releaseRadius - 0.1, y:0, position:null}, 1000), null);
  // 離した場所で別の位置に嵌るならそちらを使い、影を一度も出していなければ離した座標の判定に従う。
  assert.deepEqual(releasePosition(hidden, {x:0, y:0, position:[0,0]}, 1000), [0,0]);
  assert.equal(releasePosition(null, blurred, 1000), null);
});
