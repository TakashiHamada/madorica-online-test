// 実行方法: node --test game.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const sources = ['content.js', 'chat.js', 'spells.js', 'plan-parts.js', 'final-floorplans.js', 'written-plan.js'].map(path => readFileSync(__dirname + '/' + path, 'utf8'));
const { game, gradeWritten, chatReplies, smallTalk, topics, questionHints, floorplans,
  writtenPlan, writtenMap, learnedSpells, messageSpell, spellEffect, jobsitePage, progressIndex } =
  runInNewContext(sources.join('\n') + '\n({game,gradeWritten,chatReplies,smallTalk,topics,questionHints,floorplans,writtenPlan,writtenMap,learnedSpells,messageSpell,spellEffect,jobsitePage,progressIndex})', { icon: () => '' });

test('筆記は問1〜4が4択、問5が5択。初回から正解可能で問5の順番違いは不合格', () => {
  assert.equal(game.questions.length, 5);
  assert.deepEqual(Array.from(game.questions, ([, options]) => options.length), [4,4,4,4,5]);
  const answers = [4, 3, 4, 1, 3];
  const order = [5, 2, 4, 1, 4, 2, 3];
  assert.deepEqual([...gradeWritten(answers, order)], []);
  assert.deepEqual([...gradeWritten(answers, [2,...order])], []);
  for (const wrong of [[3], [5,2,4,1,2,4,3], order.slice(0,-1), [5,2,4,1,4,2,2,3], [...order,2,3]]) {
    assert.deepEqual([...gradeWritten(answers, wrong)], [5]);
  }
  for (let i = 0; i < answers.length; i++) {
    assert.deepEqual([...gradeWritten(answers.with(i, 2), order)], [i+1]);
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

test('初回送信の台本は選択肢が3つと2つで、どれにも返事がある。話し手は全員グループのメンバー', () => {
  const choicePoints = game.opening.filter(line => line.choices);
  assert.deepEqual([...choicePoints.map(({choices}) => choices.length)], [3, 2]);
  for (const {choices} of choicePoints) {
    for (const [label, ...replies] of choices) assert.ok(replies.length > 0, label);
  }
  const lines = game.opening.flatMap(line => line.choices ? line.choices.flatMap(([, ...replies]) => replies) : [line]);
  for (const [speaker] of lines) assert.ok(speaker in game.group.members, speaker);
  const links = lines.filter(([, text]) => typeof text !== 'string');
  assert.deepEqual([...links.map(([, text]) => text.opens)], ['jobsite']);
  assert.match(game.jobsite.url, /^https:\/\/[^/]+\.local\//);
  assert.equal(typeof game.opening.at(-1)[1], 'string');
});

test('問５の選択肢は間取り図の部屋名で、トイレから駐車場への道順が正答の順番になり、中庭は実技最終問の枠と一致する', () => {
  const html = writtenPlan();
  const names = [...html.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map(match => match[1]);
  const options = game.questions.at(-1)[1];
  for (const option of options) assert.ok(names.includes(option), option);
  const route = ['トイレ','廊下','主寝室','WIC','主寝室','廊下','駐車場'];
  assert.deepEqual(route.map(room => options.indexOf(room) + 1), [...game.sequence]);
  assert.ok(html.includes(floorplans.areaPath(floorplans.levels.at(-1).courtyard)));
  // 間取り図の家は実技3の白い枠と同じ大きさで、中庭も同じマス。
  const level = floorplans.levels.at(-1);
  assert.deepEqual([writtenMap.length, ...new Set(writtenMap.map(row => row.length))], [level.height, level.width]);
  const garden = writtenMap.flatMap((row, y) => Array.from(row).flatMap((cell, x) => cell === '.' ? [x + ',' + y] : []));
  assert.deepEqual([...garden].sort(), [...level.courtyard].sort());
});

test('問題文全文の返信は番号やキーワードへの返信と区別し、問３以外で魔法が登場する', () => {
  const spells = ['expand','rescue',undefined,'unlock','translate'];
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

test('魔法就職の記事を本文だけ、または見出しや鍵の表示ごと貼っても、進行に合う案内が返る', () => {
  const {jobsitePage, chatReplies, learnedSpells} = runInNewContext(
    sources.join('\n') + '\n({jobsitePage,chatReplies,learnedSpells})', { icon: () => '' });
  const articles = () => Array.from(jobsitePage().matchAll(/<article class="voice">([\s\S]*?)<\/article>/g),
    ([, html]) => [html.match(/<p>(.*?)<\/p>/)[1], html.replace(/<[^>]+>/g, '\n')]);
  const original = articles();
  assert.equal(original.length, 4);
  const reply = text => chatReplies(text)[0][1];
  for (const text of original.flat()) {
    assert.match(reply(text), /問５/);
    assert.equal(messageSpell(reply(text)), undefined);
  }
  learnedSpells.add('translate');
  assert.match(jobsitePage(), /ここから先の口コミは閲覧できません/);
  assert.doesNotMatch(jobsitePage(), /data-cast/);
  const translated = articles();
  for (const text of [...original.flat(), ...translated.flat()]) {
    assert.match(reply(text), /問４/);
    assert.equal(messageSpell(reply(text)), undefined);
  }
  learnedSpells.add('unlock');
  assert.doesNotMatch(jobsitePage(), /🔒|data-cast/);
  for (const {lead,rest} of game.jobsite.voices) assert.ok(jobsitePage().includes(lead + rest));
  articles().forEach((copies, i) => {
    for (const text of copies) assert.ok(reply(text).includes('問' + '４１３２'[i]));
  });
  assert.match(reply(game.magic.written.slice(0, -3)), /途中で切れてる/);
});

test('４つの魔法に効果説明がある。解錠を先に覚えても、翻訳の習得で全文が日本語になる', () => {
  const {voices, locked} = game.jobsite;
  for (const id of Object.keys(game.spells)) assert.ok(spellEffect(id));
  const initial = jobsitePage();
  assert.doesNotMatch(initial, /魔法就職|口コミ|マドリカ|体験談/);
  assert.equal(initial.split('🔒').length - 1, 4);
  learnedSpells.add('unlock');
  assert.match(spellEffect('unlock'), /魔法文字/);
  const unlocked = jobsitePage();
  assert.doesNotMatch(unlocked, /🔒|魔法就職|口コミ|マドリカ|体験談/);
  assert.ok(unlocked.match(/<p>.*?<\/p>/g).every((article,i) =>
    article.length > initial.match(/<p>.*?<\/p>/g)[i].length));
  learnedSpells.add('translate');
  assert.match(spellEffect('translate'), /続きまで日本語/);
  const translated = jobsitePage();
  assert.match(translated, /aria-current="page">口コミ/);
  assert.equal(translated.match(/disabled/g).length, 3);
  assert.ok(!translated.includes(locked));
  for (const {lead, rest} of voices) assert.ok(translated.includes(lead + rest));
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

test('筆記と実技の魔法文章を区別して全文翻訳する', () => {
  const reply = chatReplies(game.magic.written.replaceAll(' ', '\n'));
  assert.equal(reply[1][1], '試験じゃ、ホンヤークも禁止だったし');
  assert.equal(reply[3][1], '“トイレに行ったら、クローゼットで着替えて、車で出社。どの順番？”');
  for (const [device, text] of [['wheel', 'ホイールで拡大縮小'], ['pinch', 'ピンチで拡大縮小']]) {
    const [spell] = game.magic.zoom[device];
    const replies = chatReplies('これ読める？ ' + spell);
    assert.ok(replies[0][1].includes(text));
    assert.equal(replies.length, 2);
  }
  assert.notEqual(chatReplies(game.magic.written.slice(0, -2))[0][1], reply[0][1]);
});

test('問５の会話は３回の返信を待ち、最後にだけ正答の順番を伝える', () => {
  const script = chatReplies('問５．　' + game.magic.written);
  const prompts = [];
  const answers = [];
  script.forEach((line, i) => {
    if (line.choices) {
      assert.equal(line.choices.length, 1);
      prompts.push([i, line.choices[0][0]]);
    } else {
      assert.ok(line[0] in game.group.members);
      if (line[1].includes('→')) answers.push(i);
    }
  });
  assert.deepEqual(prompts, [
    [7, 'でも、どれか１つしか選べないよ？'],
    [10, 'どういうこと？'],
    [12, 'もう答えを教えて！']
  ]);
  assert.deepEqual(answers, [script.length - 1]);
  assert.equal(script.at(-1)[1], '５→２→４→１→４→２→３の順番に、選択肢を選べばいいはずだ！');
});

const solutions = [
  {A:[0,0], C:[2,0], G:[0,2], E:[2,2]},
  {A:[0,0], B:[2,0], C:[5,0], D:[1,2], E:[3,2], F:[6,2], G:[1,4], H:[7,4]},
  {A:[0,0], B:[4,0], C:[7,0], G:[0,3], H:[7,3], D:[0,6], E:[4,9], F:[7,6]}
];
const {levels, solved, connected, fits, settings} = floorplans;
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

test('進行度は全11段階。筆記は初回送信と口コミの魔法の数で進み、実技の各問もそれぞれ順番どおりの番号に対応する', () => {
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
    // どちらの魔法を先に覚えても同じ番号に進む。
    assert.equal(progressIndex(phase, {attempts: 1, learned: new Set(['translate'])}), at('jobsite1'));
    assert.equal(progressIndex(phase, {attempts: 2, learned: new Set(['unlock', 'expand'])}), at('jobsite1'));
    assert.equal(progressIndex(phase, {attempts: 1, learned: new Set(['unlock', 'translate'])}), at('jobsite2'));
  }
  const practical = floorplans.levels.map((_, practicalStep) => progressIndex('practical', {practicalStep}));
  assert.deepEqual([...practical], [at('practical1'), at('practical2'), at('practical3')]);
  floorplans.levels.forEach((_, practicalStep) => assert.equal(progressIndex('retry', {practicalStep}), practical[practicalStep]));
  assert.equal(progressIndex('hired', {attempts: 1, learned: new Set(['translate'])}), at('hired'));
  // 途中開始で覚えている魔法は、その段階の番号と食い違わない。
  for (const id of ['jobsite1', 'jobsite2'])
    assert.equal(progressIndex('written', {attempts: 1, learned: new Set(stages[at(id)].spells)}), at(id));
});

test('後日談で同期に相談するとタスケール、実技の最終問題の右下の魔法文字を送るとトビダースの名前が返事に出る', () => {
  const teaches = (lines, id) => lines.some(([sender, text]) => sender in game.group.members && messageSpell(text) === id);
  assert.ok(teaches(game.consultReplies.rescue, 'rescue'));
  const replies = chatReplies('これ読める？\n' + game.magic.expand[0].replaceAll(' ', '\n'));
  assert.ok(teaches(replies, 'expand'));
  assert.ok(replies[0][1].includes(game.magic.expand[1]));
  // 途中までしか送らなかったときは、全文を送るよう案内する。
  assert.ok(!teaches(chatReplies(game.magic.expand[0].slice(0, -3)), 'expand'));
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
  const answer = hints.stages.jobsite2.at(-1);
  const digit = n => '０１２３４５６７８９'[n];
  game.questions.slice(0, -1).forEach(([, options, correct], i) => {
    assert.ok(answer.includes('問' + digit(i + 1) + '：' + digit(correct) + '「' + options[correct - 1] + '」'), '問' + (i + 1));
  });
  assert.ok(answer.includes(game.sequence.map(digit).join('→')));
});
