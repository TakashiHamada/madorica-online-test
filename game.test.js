// 実行方法: node --test game.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const sources = ['sound-settings.js', 'content.js', 'company.js', 'chat-replies.js', 'spells.js', 'plan-parts.js', 'floorplans.js', 'written-plan.js', 'ending.js'].map(path => readFileSync(__dirname + '/' + path, 'utf8'));
const { game, soundSettings, homepage, gradeWritten, chatReplies, smallTalk, topics, questionHints, floorplans,
  writtenPlan, writtenMap, learnedSpells, messageSpell, jobsitePage, progressIndex, endingPage, afterStoryPage } =
  runInNewContext(sources.join('\n') + '\n({game,soundSettings,homepage,gradeWritten,chatReplies,smallTalk,topics,questionHints,floorplans,writtenPlan,writtenMap,learnedSpells,messageSpell,jobsitePage,progressIndex,endingPage,afterStoryPage})',
    { icon: () => '', URL, location: { href: 'https://example.com/arg/madorica/?debug&start=10' } });

test('会社案内の目次・仮画像と、初回受験と受験中のボタン', () => {
  const home = homepage(false);
  const links = [...home.matchAll(/href="#([^"]+)"/g)];
  assert.ok(links.some(([, id]) => id === 'company-exam'));
  for (const [, id] of links) assert.ok(home.includes(`id="${id}"`), id);
  for (const [, path] of home.matchAll(/<img src="([^"]+)"/g)) {
    assert.ok(require('node:fs').existsSync(__dirname + '/' + path), path);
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
  for (const path of Object.values(faces)) assert.ok(require('node:fs').existsSync(__dirname + '/' + path), path);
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
  assert.match(translation, /トイレ.*駐車場/);
  assert.ok(html.includes(floorplans.areaPath(floorplans.levels.at(-1).courtyard)));
  // 間取り図の家は実技3の白い枠と同じ大きさで、中庭も同じマス。
  const level = floorplans.levels.at(-1);
  assert.deepEqual([writtenMap.length, ...new Set(writtenMap.map(row => row.length))], [level.height, level.width]);
  const garden = writtenMap.flatMap((row, y) => Array.from(row).flatMap((cell, x) => cell === '.' ? [x + ',' + y] : []));
  assert.deepEqual([...garden].sort(), [...level.courtyard].sort());
});

test('問題文全文の返信は番号やキーワードへの返信と区別し、問２と問４で魔法が登場する', () => {
  const spells = [undefined,'rescue',undefined,'unlock',undefined];
  // 魔法就職の案内は一度きりなので、先に済ませた状態で返事だけを比べる。
  const {game, chatReplies, messageSpell} = runInNewContext(
    sources.join('\n') + '\njobsiteIntroduced = true;\n({game,chatReplies,messageSpell})', { icon: () => '' });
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
  assert.equal(chatReplies(game.questions[1][0])[1][1], 'どうせ会社からは出られないってどういうこと？');
  assert.equal(chatReplies(game.questions[2][0])[0][1], '４番の選択肢ヤバいだろ');
});

test('魔法就職のURLは、問２〜４の問題文を初めて送ったときに一度だけ、返事のあとに出る。問１は社長挨拶へ誘導する', () => {
  for (const first of [1, 2, 3]) {
    const {game, chatReplies} = runInNewContext(sources.join('\n') + '\n({game,chatReplies})', { icon: () => '' });
    // 問１・問５の問題文や問題番号では出ない。
    assert.equal(chatReplies(game.magic.written), game.writtenHelp);
    assert.equal(chatReplies(game.questions[0][0]), game.promptReplies[0]);
    assert.ok(game.promptReplies[0].some(([, text]) => text.includes('ホームページ')));
    assert.equal(chatReplies('問' + (first + 1)).length, 1);
    const replies = chatReplies(game.questions[first][0]);
    assert.deepEqual([...replies], [...game.promptReplies[first], ...game.jobsiteIntro]);
    game.questions.slice(0, -1).forEach(([prompt], i) => assert.equal(chatReplies(prompt), game.promptReplies[i]));
  }
});

test('魔法就職は最初から日本語で、鍵が開くまで続きは出ない。記事を貼ると進行に合う案内が返る', () => {
  const {game, jobsitePage, chatReplies, learnedSpells, unlockedPlaces, messageSpell} = runInNewContext(
    sources.join('\n') + '\n({game,jobsitePage,chatReplies,learnedSpells,unlockedPlaces,messageSpell})', { icon: () => '' });
  const {voices, locked} = game.jobsite;
  const articles = () => Array.from(jobsitePage().matchAll(/<article class="voice">([\s\S]*?)<\/article>/g),
    ([, html]) => [html.match(/<p>(.*?)<\/p>/)[1], html.replace(/<[^>]+>/g, '\n')]);
  const reply = text => chatReplies(text)[0][1];
  const initial = jobsitePage();
  assert.match(initial, /魔法就職/);
  assert.match(initial, /aria-current="page">口コミ/);
  assert.equal(initial.match(/disabled/g).length, 3);
  assert.equal(initial.split('🔒 ' + locked).length - 1, 4);
  for (const {title, lead, rest} of voices) {
    assert.ok(initial.includes(title) && initial.includes(lead));
    assert.ok(!initial.includes(rest));
  }
  assert.equal(articles().length, 4);
  for (const text of [...articles().flat(), locked]) {
    assert.match(reply(text), /問４/);
    assert.equal(messageSpell(reply(text)), undefined);
  }
  // カギアケールを覚えただけでは開かない。魔法就職のページで使うよう案内する。
  learnedSpells.add('unlock');
  assert.equal(jobsitePage(), initial);
  for (const text of [...articles().flat(), locked]) assert.equal(reply(text), game.jobsite.help.cast);
  unlockedPlaces.add('jobsite');
  const unlocked = jobsitePage();
  // 鍵を開けた瞬間だけ、続きを包んでふわっと出す。
  const revealed = jobsitePage({reveal: true});
  for (const {rest} of voices) assert.ok(revealed.includes('<span class="voice-rest">' + rest + '</span>'));
  assert.doesNotMatch(unlocked, /🔒|data-cast/);
  assert.ok(!unlocked.includes(locked));
  for (const {lead, rest} of voices) assert.ok(unlocked.includes(lead + rest));
  articles().forEach((copies, i) => {
    for (const text of copies) assert.ok(reply(text).includes('問' + '４１３２'[i]));
  });
  assert.match(reply(locked), /もう鍵は開いてる/);
  assert.match(reply(game.magic.written.slice(0, -3)), /途中で切れてる/);
});

test('魔法は３つで、どれにも効果説明がある。魔法文字を訳す魔法はない', () => {
  assert.deepEqual(Object.keys(game.spells).sort(), ['expand', 'rescue', 'unlock']);
  for (const id of Object.keys(game.spells)) assert.ok(game.spellEffects[id], id);
  assert.deepEqual(Object.keys(game.spellEffects).sort(), Object.keys(game.spells).sort());
});

test('スタートメニューから使う演出は３つの魔法すべてにあり、変化は演出の途中で起きる', () => {
  assert.deepEqual(Object.keys(game.spellCasts).sort(), Object.keys(game.spells).sort());
  for (const [id, {type, summary, changeAt, duration, changeSound}] of Object.entries(game.spellCasts)) {
    assert.ok(type, id);
    assert.ok(summary, id);
    assert.ok(changeAt > 0 && changeAt < duration, id);
    assert.ok(changeSound, id);
  }
  // 魔法就職で錠前が外れて爆発する演出は、演出の層が消える前に終わる。
  const {changeAt, duration, lockPop, lockBlast, revealDuration} = game.spellCasts.unlock;
  assert.ok(lockPop > 0 && lockBlast > 0 && changeAt + lockPop + lockBlast <= duration);
  assert.ok(revealDuration > 0);
  for (const key of ['brand', 'heading', 'empty', 'unknown', 'noEffect']) assert.ok(game.startMenu[key], key);
});

test('魔法を使った瞬間は Unity 版と同じく、魔法陣と画面枠を出し、魔法の種類と名前を見せてから魔法ごとの演出に移る', () => {
  const {fadeIn, titleDuration, veilFadeOut, circleFadeOut} = game.spellCastIntro;
  for (const ms of [fadeIn, veilFadeOut, circleFadeOut]) assert.ok(ms >= 0);
  assert.ok(titleDuration > fadeIn);
  assert.equal(game.spellCasts.rescue.type, '脱出魔法');
  const css = readFileSync(__dirname + '/spell-cast.css', 'utf8');
  const images = [...css.matchAll(/url\("([^"]+)"\)/g)].map(([, path]) => path);
  assert.deepEqual(images.sort(), ['assets/magic/circle.webp', 'assets/magic/frame.webp']);
  for (const path of images) assert.ok(require('node:fs').existsSync(__dirname + '/' + path), path);
  const script = readFileSync(__dirname + '/spell-cast.js', 'utf8');
  for (const path of images) assert.ok(script.includes(`'${path}'`), path + ' を先に読み込む');
});

test('効果音と曲の音源はすべて assets/sounds にあり、音量は0（鳴らない）〜1（最大）。魔法を唱える音は Unity 版の魔法成功音', () => {
  const sounds = [...Object.entries(game.sounds), ...Object.entries(game.spellCasts).map(([id, cast]) => [id, cast.changeSound])];
  for (const [name, {file, volume}] of sounds) {
    if (file === null) continue;
    assert.match(file, /^assets\/sounds\/.+\.mp3$/, name);
    assert.ok(require('node:fs').existsSync(__dirname + '/' + file), file);
    assert.ok(volume >= 0 && volume <= 1, name);
  }
  assert.equal(game.sounds.spellCast.file, 'assets/sounds/magic_cast.mp3');
  // 不合格の音は筆記・実技で共通（Unity 版のゲームオーバーの笑い声）。
  assert.equal(game.sounds.writtenFailed.file, game.sounds.practicalFailed.file);
  assert.equal(game.sounds.practicalFailed.file, 'assets/sounds/game_over_laugh.mp3');
  // 筆記の合格と実技の正解の音も共通（決定音）。
  assert.equal(game.sounds.writtenPassed.file, game.sounds.puzzleNext.file);
  assert.ok(game.masterVolume >= 0 && game.masterVolume <= 1 && game.musicFadeOut > 0);
});

test('タスクバーの音量の最初の状態は0〜1で、音量ウィンドウはタスクバーの中にあり app.js の後に読み込む', () => {
  const {initialVolume, initialMuted} = soundSettings.volumeControl;
  assert.ok(initialVolume >= 0 && initialVolume <= 1);
  assert.equal(typeof initialMuted, 'boolean');
  assert.ok(game.sounds.volumePreview.file);
  const html = readFileSync(__dirname + '/index.html', 'utf8');
  const osbar = html.slice(html.indexOf('id="osbar"'), html.indexOf('</header>'));
  for (const id of ['volume-button', 'volume-window', 'volume-notice']) assert.ok(osbar.includes(`id="${id}"`), id);
  assert.ok(html.indexOf('src="sound-settings.js"') < html.indexOf('src="content.js"'));
  assert.ok(html.indexOf('src="app.js"') < html.indexOf('src="volume-control.js"'));
  assert.ok(html.includes('href="volume-control.css"'));
});

test('ブラウザのタブは進行順に4つ並び、最初はマドリカ不動産だけが出ている', () => {
  const html = readFileSync(__dirname + '/index.html', 'utf8');
  const tabs = [...html.matchAll(/<button class="tab"[^>]*data-tab="(\w+)"[^>]*>/g)];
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

test('筆記と実技の魔法文章を区別して、同期が全文を読む。読むのに魔法は使わない', () => {
  const reply = chatReplies(game.magic.written.replaceAll(' ', '\n'));
  assert.ok(reply.every(line => line.choices || messageSpell(line[1]) === undefined));
  assert.equal(reply[3][1], '“トイレに行ったら、キッチンでコーヒーを取って、着替えて、目覚まし時計をセットして、駐車場へ。どの順番？”');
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
  assert.match(hints, /問題の中には、間取り図があります/);
  assert.match(hints, /トイレから駐車場までの道を辿/);
});

const solutions = [
  {A:[0,0], C:[2,0], G:[0,2], E:[2,2]},
  {A:[0,0], B:[2,0], C:[5,0], D:[1,2], E:[3,2], F:[6,2], G:[1,4], H:[7,4]},
  {A:[0,0], B:[4,0], C:[7,0], G:[0,3], H:[7,3], D:[0,6], E:[4,9], F:[7,6]}
];
const {levels, solved, connected, fits, snapPosition, releasePosition, settings} = floorplans;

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
test('実技1・2は枠に収まってもドアが合わなければ不合格', () => {
  const first = new Map(Object.entries(solutions[0]));
  first.set('C', [0,0]).set('A', [2,0]);
  assert.ok(!solved(levels[0], first));
  const second = new Map(Object.entries(solutions[1]));
  second.set('B', [3,2]).set('E', [2,0]);
  assert.ok(!connected(levels[1], second));
  assert.ok(!solved(levels[1], second));
});
test('実技3だけ黒い中庭よりパーツが多く、外枠に全パーツが収まる', () => {
  // 等倍では白が盤面の外まで続き、少し縮小し続けてから外枠が見える。
  const revealZoom = floorplans.revealZoom(levels[2]);
  assert.ok(settings.minZoom < revealZoom && revealZoom < settings.revealFill);
  assert.deepEqual(Array.from(levels, level => level.courtyard.size), [0,0,39]);
  assert.equal(levels[2].occupied.size, 82);
  assert.equal(levels[2].allCells.size, 121);
});

test('進行度は全11段階。筆記は初回送信・URLの案内・口コミの鍵を開けたかで進み、実技の各問もそれぞれ順番どおりの番号に対応する', () => {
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

test('問２の問題文を送るとタスケール、実技の最終問題の右下の魔法文字を送るとトビダースの名前が返事に出る', () => {
  const teaches = (lines, id) => lines.some(([sender, text]) => sender in game.group.members && messageSpell(text) === id);
  // タスケールは筆記の問２への返事でだけ覚える。クリア画面で覚え直す救済はない。
  assert.ok(teaches(game.promptReplies[1], 'rescue'));
  assert.equal(game.consultReplies, undefined);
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
  const answer = hints.stages.jobsite2.at(-1);
  const digit = n => '０１２３４５６７８９'[n];
  game.questions.slice(0, -1).forEach(([, options, correct], i) => {
    assert.ok(answer.includes('問' + digit(i + 1) + '：' + digit(correct) + '「' + options[correct - 1] + '」'), '問' + (i + 1));
  });
  assert.ok(answer.includes(game.sequence.map(digit).join('→')));
});

test('社長の電話は台詞が2〜3行ずつあり、フェードアウトと着信の振動の時間が決まっている', () => {
  const {call} = game;
  for (const line of [...call.questions, call.farewell]) {
    const rows = line.split('\n').length;
    assert.ok(rows >= 2 && rows <= 3, line);
  }
  assert.ok(call.choices.length > 0);
  for (const value of [call.fadeOut, call.darkBeforeRing, call.goodbye, call.ring.shake, call.ring.pause, call.ring.distance])
    assert.ok(Number.isFinite(value) && value > 0);
});

test('クリア画面は物語・Xへの投稿・Switch 2版の案内を1枚に並べ、隠しの後日談はXへの投稿だけでストアの案内はない', () => {
  const ending = endingPage();
  const after = afterStoryPage();
  for (const line of game.ending.story) assert.ok(ending.includes(line), line);
  for (const line of game.afterStory.story) assert.ok(after.includes(line), line);
  const shareTexts = html => [...html.matchAll(/href="(https:\/\/twitter\.com\/intent\/tweet[^"]+)"/g)]
    .map(([, href]) => new URL(href.replaceAll('&amp;', '&')).searchParams);
  const [endingShare] = shareTexts(ending);
  const [afterShare] = shareTexts(after);
  assert.equal(endingShare.get('text'), game.ending.share.text);
  assert.equal(afterShare.get('text'), game.afterStory.share.text);
  assert.ok(afterShare.get('text').includes('真の真相'));
  // siteUrl が空のときは、開いているページのフォルダのURL（?debug などは付けない）を添える。
  for (const share of [endingShare, afterShare]) {
    assert.equal(share.get('url'), 'https://example.com/arg/madorica/');
    assert.ok(share.get('text').includes('#WebARG'));
  }
  assert.ok(ending.includes(game.ending.promotion.storeUrl));
  assert.ok(ending.includes('みんなで探せ！'));
  assert.ok(!after.includes(game.ending.promotion.storeUrl));
  assert.ok(!after.includes('store-button'));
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
