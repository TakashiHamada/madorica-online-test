// スタートメニュー（start-menu.js）から魔法を使ったときの演出と、魔法で変わるOSの動き。
// どの魔法も、まず Unity 版の魔法成功演出と同じく、画面を暗転させて周囲に魔法陣を回し、中央に魔法の種類と名前を出す。
// 名前が消えると魔法ごとの演出が始まり、その途中でOSの要素が変わる。
//   カギアケール：魔法就職のページで使うと、鍵が飛んでいってアドレスバーの錠前がその場で爆発して消え、口コミの鍵が開く。
//                 鍵が開くのは一度だけ。ほかのページや、鍵を開けたあとに使っても何も起きない
//   トビダース　：ブラウザが枠を飛び出して画面いっぱいに広がる。メッセージアプリは広げない。
//                 すでに広がっているときに使っても何も起きない
//   タスケール　：ハートが集まって案内役（ヒント）を呼ぶ。クリア画面で使ったときだけ、隠しの後日談へ進む
// 文言と時間は content.js の game.spellCastIntro と game.spells、音は sound-settings.js、色と大きさは spell-cast.css、
// 部品の数と散らばり方は下の particles、魔法陣と画面枠の画像は assets/magic。
const castSpell = (() => {
  // 演出で飛び散る部品の数と散らばり方。
  const particles = {
    lockSparks: 6,          // 錠前から飛び散る星の数
    lockShards: 12,         // 錠前のかけらの数
    shardReach: [50, 110],  // かけらが飛ぶ距離（px）
    shardSpin: 540,         // かけらが回る角度（度）
    hearts: 14,             // 画面の下から集まるハートの数
    heartSway: 60,          // ハートが左右に揺れる幅（px）
    heartSparks: 10         // ハートが集まったところから飛び散る星の数
  };
  // 魔法陣と画面枠の画像は、初めて魔法を使ったときに読み込み待ちにならないよう、先に読み込んでおく。
  for (const file of ['assets/magic/circle.webp', 'assets/magic/frame.webp']) new Image().src = file;

  // 何が起きたかを読み上げる。
  const log = create('p', {className: 'cast-log'});
  log.setAttribute('aria-live', 'polite');
  osbar.append(log);

  // ---- 演出の部品 ----
  // Unity 版の画面（Canvas）は 1920×1080 を基準に、幅と高さを半々に見て拡大縮小する（CanvasScaler の Match 0.5）。
  // 魔法陣と名前の大きさを同じ比率にするため、その倍率を --cast-scale として spell-cast.css に渡す。
  const unityScreen = {width: 1920, height: 1080};
  const unityScale = () => Math.sqrt(innerWidth / unityScreen.width * innerHeight / unityScreen.height);

  // 演出の層。通話中はOSバーと一緒に #call の中に置き、通話画面の上に出す。
  // 最初に出す部品（暗くする幕・画面枠・魔法陣・魔法の種類と名前）は spell-cast.css が時間どおりに出し入れする。
  function createLayer(id) {
    const {type, name, effect, changeAt, duration} = game.spells[id];
    const {fadeIn, titleDuration, veilFadeOut, circleFadeOut, quickDuration} = game.spellCastIntro;
    const layer = create('div', {className: 'spell-cast'});
    layer.setAttribute('aria-hidden', 'true');
    const times = {
      '--cast-fade-in': fadeIn, '--cast-title': titleDuration, '--cast-veil-out': veilFadeOut,
      '--cast-circle-out-at': titleDuration + duration, '--cast-circle-out': circleFadeOut, '--cast-quick': quickDuration,
      // 魔法ごとの演出の部品は名前が消えてから置くので、これらはそこから数える。
      '--cast-change': changeAt, '--cast-after': duration - changeAt
    };
    for (const [property, ms] of Object.entries(times)) layer.style.setProperty(property, ms + 'ms');
    layer.style.setProperty('--cast-scale', unityScale());
    // 名前の下に小さく、魔法を覚えたダイアログと同じ（ぼかした）効果の説明を出す。Unity 版にはない Web 版だけの行。
    layer.innerHTML = `<div class="cast-veil"></div>
      <div class="cast-border"></div>
      <div class="cast-circle"></div>
      <p class="cast-title"><span class="cast-type">${type}</span><b class="cast-name">${name}</b><small class="cast-effect">${effect}</small></p>`;
    osbar.parentElement.append(layer);
    return layer;
  }
  // 魔法ごとの演出の部品を1つ、point を中心に置く（.cast-frame だけは左上）。styles は CSS の変数やプロパティ。
  function addPart(layer, className, point, {icon, styles = {}} = {}) {
    const part = create(icon ? 'i' : 'span', {className: 'cast-piece ' + className});
    if (icon) part.dataset.icon = icon;
    part.style.left = point.x + 'px';
    part.style.top = point.y + 'px';
    for (const [name, value] of Object.entries(styles)) part.style.setProperty(name, value);
    layer.append(part);
    return part;
  }
  // 当たったところで広がる光の輪と、飛び散る星。
  function addBurst(layer, point, sparks) {
    addPart(layer, 'cast-ring', point);
    for (let i = 0; i < sparks; i++) addPart(layer, 'cast-spark', point, {styles: {'--angle': i * 360 / sparks + 'deg'}});
  }
  // 魔法の中心は画面の中央（魔法陣と、魔法の名前を出していた位置）。
  const screenCenter = () => ({x: innerWidth / 2, y: innerHeight / 2});
  // 狙う要素の中心。通話画面の裏に隠れているものや、表示されていないものは狙わない。
  function centerOf(element) {
    if (call.open && !call.contains(element)) return null;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2};
  }
  const random = (min, max) => min + Math.random() * (max - min);

  // ---- 魔法ごとの演出とOSの変化 ----
  // それぞれ演出の部品を置き、OSを変える関数を返す。その関数は読み上げる文を返す。
  // 何も起きないときは部品を置かずに null を返す（魔法陣と名前の演出だけで終わる）。
  const effects = {
    unlock(layer) {
      // アドレスバーの錠前は、鍵の開いていない魔法就職のページを開いている間だけ出ている（browser.js の updateAddress）。
      // それが見えていれば（スマホでメッセージの裏に隠れていなければ）、ページの鍵を開ける。見えていなければ何も起きない。
      const lock = $('.address').classList.contains('has-lock') && !$('#browser').inert && centerOf($('.address i'));
      if (!lock) return null;
      // 鍵が画面の中央から錠前まで飛んで回る。
      const from = screenCenter();
      addPart(layer, 'cast-key', lock, {icon: 'unlock', styles: {'--dx': from.x - lock.x + 'px', '--dy': from.y - lock.y + 'px'}});
      // 鍵を回した瞬間に、錠前がその場で大きくなって消え、同じ場所で爆発する。
      const {lockPop, lockBlast} = game.spells.unlock;
      layer.style.setProperty('--lock-pop', lockPop + 'ms');
      layer.style.setProperty('--lock-blast', lockBlast + 'ms');
      addPart(layer, 'cast-lock', lock, {icon: 'lock-open'});
      addBurst(layer, lock, particles.lockSparks);
      addPart(layer, 'cast-blast', lock);
      addPart(layer, 'cast-blast-ring', lock);
      for (let i = 0; i < particles.lockShards; i++) {
        addPart(layer, 'cast-shard', lock, {styles: {
          '--angle': i * 360 / particles.lockShards + random(-12, 12) + 'deg',
          '--reach': random(...particles.shardReach) + 'px',
          '--spin': random(-particles.shardSpin, particles.shardSpin) + 'deg'
        }});
      }
      return () => {
        unlockJobsite();
        return '魔法就職の鍵が開き、口コミの続きが読めるようになりました';
      };
    },

    expand(layer) {
      const frame = $('#browser');
      if (frame.classList.contains('popped-out')) return null;
      // 広げるのはブラウザだけ。メッセージアプリが手前にあるときは、ブラウザを手前に出してから広げる。
      if (state.front !== 'browser') bringForward('browser');
      // ウィンドウの縁が光り、四隅の矢じりが外へ飛ぶ。通話画面の裏に隠れているときは、画面の中ほどに出す。
      const rect = centerOf(frame) ? frame.getBoundingClientRect()
        : new DOMRect(innerWidth * .2, innerHeight * .2, innerWidth * .6, innerHeight * .5);
      for (const delay of [0, 160]) {
        addPart(layer, 'cast-frame', {x: rect.left, y: rect.top},
          {styles: {width: rect.width + 'px', height: rect.height + 'px', '--frame-delay': delay + 'ms'}});
      }
      for (const [corner, x, y] of [['tl', 0, 0], ['tr', 1, 0], ['bl', 0, 1], ['br', 1, 1]]) {
        const mark = addPart(layer, 'cast-corner', {x: rect.left + rect.width * x, y: rect.top + rect.height * y},
          {styles: {'--ox': x ? 1 : -1, '--oy': y ? 1 : -1}});
        mark.dataset.corner = corner;
      }
      // 飛び出す前に、ウィンドウが力をためて跳ねる。CSSの登場アニメーションを再生し直さないよう、ここで動かす。
      if (!reducedMotion.matches) {
        frame.animate([
          {transform: 'none'},
          {transform: 'translateY(6px) scale(.985)', offset: .45},
          {transform: 'translateY(-14px) scale(1.02)', offset: .85},
          {transform: 'none'}
        ], {duration: game.spells.expand.changeAt, easing: 'ease-in-out'});
      }
      return () => {
        // 広がったら元には戻さない。大きさの変化は魔法の間（leaping）だけ動かす。
        // 普段から動かすと、画面の大きさを変えたときに遅れて追いかけてしまう。
        frame.classList.add('leaping', 'popped-out');
        const leap = parseFloat(getComputedStyle(frame).transitionDuration) * 1000 || 0;
        setTimeout(() => frame.classList.remove('leaping'), leap + 50);
        return 'ブラウザが枠を飛び出しました';
      };
    },

    rescue(layer) {
      const {changeAt, duration} = game.spells.rescue;
      // クリア画面（call.js の showEnding）で使うと、隠しの後日談へ進む。ハートは画面の中央に集まる。
      const toAfterStory = call.open && call.dataset.scene === 'ending';
      const to = toAfterStory ? screenCenter() : centerOf(hintWindow.revealButton()) ?? screenCenter();
      // 画面の下からハートが集まってくる。
      for (let i = 0; i < particles.hearts; i++) {
        const delay = random(0, changeAt * .4);
        addPart(layer, 'cast-heart', to, {icon: 'rescue', styles: {
          '--dx': random(0, innerWidth) - to.x + 'px',
          '--dy': innerHeight + 40 - to.y + 'px',
          '--sway': random(-particles.heartSway, particles.heartSway) + 'px',
          '--heart-delay': delay + 'ms',
          '--heart-rise': changeAt - delay + 'ms'
        }});
      }
      addPart(layer, 'cast-big-heart', to, {icon: 'rescue'});
      addBurst(layer, to, particles.heartSparks);
      return () => {
        if (toAfterStory) {
          // 魔法陣が消えきってから暗転する（call.js の showAfterStory）。
          const {circleFadeOut, quickDuration} = game.spellCastIntro;
          setTimeout(showAfterStory, reducedMotion.matches ? quickDuration : duration - changeAt + circleFadeOut);
          return '隠された後日談へ進みます';
        }
        hintWindow.open();
        if (!reducedMotion.matches) {
          hintWindow.panel.animate([
            {transform: 'translateY(24px) scale(.9)', opacity: 0},
            {transform: 'translateY(-8px) scale(1.03)', opacity: 1, offset: .6},
            {transform: 'none', opacity: 1}
          ], {duration: 420, easing: 'ease-out'});
        }
        return '案内役を呼びました';
      };
    }
  };

  // ---- 魔法を使う ----
  let casting = false;
  // 名前を出している間（titleDuration）は何も変えず、名前が消えてから魔法ごとの演出を置く。
  // 狙う位置（錠前・ブラウザ・ヒントのボタンなど）はその時点の画面で決める。
  // 「視差効果を減らす」設定（quick）のときは、名前だけを短く出してすぐに変化させる。
  function cast(id) {
    if (casting) return;
    casting = true;
    // 演出中に同期の返信などで進行度が変わっても、次の段階にタスケールを持ち越さない。
    const castStage = hintWindow.stage;
    const rescueExpired = () => id === 'rescue' && hintWindow.stage !== castStage;
    const {changeAt, duration} = game.spells[id];
    const {titleDuration, circleFadeOut, quickDuration} = game.spellCastIntro;
    const quick = reducedMotion.matches;
    const layer = createLayer(id);
    // 唱える音は Unity 版で魔法コマンドが成功し、魔法陣と魔法の名前が出るときの音。
    playSound('spellCast');
    setTimeout(() => {
      const change = rescueExpired() ? null : effects[id](layer);
      // 何も起きないときは、魔法ごとの演出の時間を待たずに、名前が消えたところで魔法陣を消す。
      const effectLength = change ? duration : 0;
      layer.style.setProperty('--cast-circle-out-at', titleDuration + effectLength + 'ms');
      setTimeout(() => {
        layer.remove();
        casting = false;
      }, quick ? quickDuration : effectLength + circleFadeOut);
      if (!change) {
        log.textContent = game.startMenu.noEffect;
        return;
      }
      drawIcons(layer);
      setTimeout(() => {
        if (rescueExpired()) return;
        log.textContent = change();
        // 唱える音は変化の後も鳴り続けることがあるので、変化の音はその上に重ねる。
        playSound(soundSettings.spellChangeSounds[id], {holdsQuiet: false});
      }, quick ? 0 : changeAt);
    }, quick ? 0 : titleDuration);
  }
  return cast;
})();
