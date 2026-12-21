// 画面左下のスタートボタンとメニュー、そこから使う魔法の演出。app.js の後に読み込む。
// メニューには覚えた魔法を並べ、押すと魔法ごとの演出の途中でOSの要素が変わる。
//   カギアケール：鍵が飛んでいき、アドレスバーの錠前を開け閉めする
//   トビダース　：手前のウィンドウが枠を飛び出して画面いっぱいに広がる（もう一度で元に戻る）
//   タスケール　：ハートが集まって案内役（ヒント）を呼ぶ。後日談の選択肢が出ていれば同期を助けに行く
// 文言と時間と音は content.js の game.startMenu / game.spellCasts、音量は sound-settings.js、色と大きさは spell-cast.css。
const spellMenu = (() => {
  const button = $('#start-button');
  const menu = $('#start-menu');
  const list = menu.querySelector('.start-spells');
  const empty = menu.querySelector('.start-empty');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // 演出を減らす設定のときは、名前だけを短く出してすぐに変化させる。
  const quickDuration = 900;
  let casting = false;

  menu.querySelector('.start-band').textContent = game.startMenu.brand;
  menu.querySelector('h2').textContent = game.startMenu.heading;
  empty.textContent = game.startMenu.empty;
  // 何が起きたかを読み上げる。
  const log = document.createElement('p');
  log.className = 'cast-log';
  log.setAttribute('aria-live', 'polite');
  $('#osbar').append(log);

  // ---- メニュー ----
  function render() {
    list.replaceChildren(...Object.keys(game.spellCasts).map(id => {
      const learned = learnedSpells.has(id);
      const item = document.createElement('li');
      item.setAttribute('role', 'none');
      const entry = document.createElement('button');
      entry.type = 'button';
      entry.className = 'start-spell';
      entry.setAttribute('role', 'menuitem');
      entry.disabled = !learned;
      const mark = document.createElement('i');
      mark.dataset.icon = learned ? id : 'lock';
      const name = document.createElement('b');
      name.textContent = learned ? game.spells[id] : game.startMenu.unknown;
      const text = document.createElement('span');
      text.append(name);
      if (learned) {
        const summary = document.createElement('small');
        summary.textContent = game.spellCasts[id].summary;
        text.append(summary);
        entry.onclick = () => {
          setOpen(false);
          button.focus();
          cast(id);
        };
      }
      entry.append(mark, text);
      drawIcon(mark);
      item.append(entry);
      return item;
    }));
    empty.hidden = learnedSpells.size > 0;
  }
  function setOpen(open) {
    if (open) render();
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (!open) return;
    button.classList.remove('has-new');
    menu.querySelector('.start-spell:enabled')?.focus();
  }
  button.onclick = () => {
    playSound('menuToggle');
    setOpen(menu.hidden);
  };
  // メニューの外を押したら閉じる。通話中は #call の中でも同じ。
  document.addEventListener('pointerdown', event => {
    if (menu.hidden || menu.contains(event.target) || button.contains(event.target)) return;
    setOpen(false);
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      // 通話画面（モーダル）の Esc の既定動作も止める。
      event.preventDefault();
      setOpen(false);
      button.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...menu.querySelectorAll('.start-spell:enabled')];
    const next = items.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
    items.at(next % items.length)?.focus();
  });

  // ---- 演出の部品 ----
  // 演出の層。通話中はOSバーと一緒に #call の中に置き、通話画面の上に出す。
  function stage(id) {
    const {changeAt, duration} = game.spellCasts[id];
    const layer = document.createElement('div');
    layer.className = 'spell-cast';
    layer.dataset.spell = id;
    layer.setAttribute('aria-hidden', 'true');
    layer.style.setProperty('--cast-change', changeAt + 'ms');
    layer.style.setProperty('--cast-duration', duration + 'ms');
    layer.style.setProperty('--cast-after', duration - changeAt + 'ms');
    layer.innerHTML = `<div class="cast-veil"></div>
      <div class="cast-circle"><i data-icon="${id}"></i></div>
      <p class="cast-name"></p>`;
    layer.querySelector('.cast-name').textContent = game.spells[id];
    osbar.parentElement.append(layer);
    return layer;
  }
  function piece(layer, className, point, iconName) {
    const element = document.createElement(iconName ? 'i' : 'span');
    element.className = 'cast-piece ' + className;
    if (iconName) element.dataset.icon = iconName;
    if (point) {
      element.style.left = point.x + 'px';
      element.style.top = point.y + 'px';
    }
    layer.append(element);
    return element;
  }
  // 魔法の中心は画面の中央より少し上（spell-cast.css の .cast-circle と同じ位置）。
  const screenCenter = () => ({x: innerWidth / 2, y: innerHeight * .42});
  // 狙う要素の中心。通話画面の裏に隠れているものや、表示されていないものは狙わない。
  function centerOf(element) {
    if (!element || (call.open && !call.contains(element))) return null;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, rect};
  }
  // 当たったところで広がる光の輪と、飛び散る星。
  function burst(layer, point, count = 8) {
    piece(layer, 'cast-ring', point);
    for (let i = 0; i < count; i++) {
      piece(layer, 'cast-spark', point).style.setProperty('--angle', i * 360 / count + 'deg');
    }
  }
  const random = (min, max) => min + Math.random() * (max - min);

  // ---- 魔法ごとの演出とOSの変化 ----
  // それぞれ演出の部品を置き、OSを変える関数を返す。その関数は読み上げる文を返す。
  const effects = {
    unlock(layer) {
      const lock = $('.address i');
      const from = screenCenter();
      const to = centerOf(lock) ?? from;
      const opening = lock.dataset.icon !== 'lock-open';
      layer.dataset.mode = opening ? 'open' : 'close';
      const key = piece(layer, 'cast-key', to, 'unlock');
      key.style.setProperty('--dx', from.x - to.x + 'px');
      key.style.setProperty('--dy', from.y - to.y + 'px');
      burst(layer, to);
      return () => {
        lock.dataset.icon = opening ? 'lock-open' : 'lock';
        drawIcon(lock);
        $('.address').classList.toggle('unlocked', opening);
        return opening ? 'アドレスバーの錠前が開きました' : 'アドレスバーの錠前を閉めました';
      };
    },

    expand(layer) {
      const frame = $('#' + state.front);
      const popping = !frame.classList.contains('popped-out');
      layer.dataset.mode = popping ? 'out' : 'in';
      const rect = centerOf(frame)?.rect ?? new DOMRect(innerWidth * .2, innerHeight * .2, innerWidth * .6, innerHeight * .5);
      for (const delay of [0, 160]) {
        const outline = piece(layer, 'cast-frame');
        Object.assign(outline.style, {left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px'});
        outline.style.setProperty('--frame-delay', delay + 'ms');
      }
      for (const [corner, x, y] of [['tl', 0, 0], ['tr', 1, 0], ['bl', 0, 1], ['br', 1, 1]]) {
        const mark = piece(layer, 'cast-corner', {x: rect.left + rect.width * x, y: rect.top + rect.height * y});
        mark.dataset.corner = corner;
        mark.style.setProperty('--ox', x ? 1 : -1);
        mark.style.setProperty('--oy', y ? 1 : -1);
      }
      // 飛び出す前に、ウィンドウが力をためて跳ねる。CSSの登場アニメーションを再生し直さないよう、ここで動かす。
      if (!reducedMotion.matches) {
        frame.animate([
          {transform: 'none'},
          {transform: 'translateY(6px) scale(.985)', offset: .45},
          {transform: 'translateY(-14px) scale(1.02)', offset: .85},
          {transform: 'none'}
        ], {duration: game.spellCasts.expand.changeAt, easing: 'ease-in-out'});
      }
      return () => {
        setPoppedOut(frame, popping);
        return popping ? 'ウィンドウが枠を飛び出しました' : 'ウィンドウを元の大きさに戻しました';
      };
    },

    rescue(layer) {
      const {changeAt, duration} = game.spellCasts.rescue;
      // 後日談の「タスケールを使う」が出ていれば、同期を助けに行く。
      const rescueButton = call.open ? call.querySelector('.rescue-action .cast') : null;
      const to = centerOf(rescueButton) ?? centerOf($('#hint-button')) ?? screenCenter();
      // 画面の下からハートが集まってくる。
      for (let i = 0; i < 14; i++) {
        const heart = piece(layer, 'cast-heart', to, 'rescue');
        const delay = random(0, changeAt * .4);
        heart.style.setProperty('--dx', random(0, innerWidth) - to.x + 'px');
        heart.style.setProperty('--dy', innerHeight + 40 - to.y + 'px');
        heart.style.setProperty('--sway', random(-60, 60) + 'px');
        heart.style.setProperty('--heart-delay', delay + 'ms');
        heart.style.setProperty('--heart-rise', changeAt - delay + 'ms');
      }
      piece(layer, 'cast-big-heart', to, 'rescue');
      burst(layer, to, 10);
      return () => {
        if (rescueButton) {
          setTimeout(rescueFriends, reducedMotion.matches ? 0 : duration - changeAt);
          return '同期を助けに行きます';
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

  // トビダースで飛び出したウィンドウ。タイトルバーの「元に戻す」でも戻せる。
  function setPoppedOut(frame, popped) {
    // 大きさの変化は魔法の間だけ動かす。普段から動かすと、画面の大きさを変えたときに遅れて追いかけてしまう。
    frame.classList.add('leaping');
    frame.classList.toggle('popped-out', popped);
    frame.querySelector('.window-restore').hidden = !popped;
    const leap = parseFloat(getComputedStyle(frame).transitionDuration) * 1000 || 0;
    setTimeout(() => frame.classList.remove('leaping'), leap + 50);
  }
  for (const restore of document.querySelectorAll('.window-restore')) {
    restore.onclick = () => setPoppedOut(restore.closest('.window'), false);
  }

  function cast(id) {
    if (casting) return;
    casting = true;
    const {changeAt, duration, changeSound} = game.spellCasts[id];
    const quick = reducedMotion.matches;
    const layer = stage(id);
    const change = effects[id](layer);
    layer.querySelectorAll('[data-icon]').forEach(drawIcon);
    // 唱える音は Unity 版で魔法コマンドが成功し、魔法陣が出るときの音。
    playSound('spellCast');
    setTimeout(() => {
      log.textContent = change();
      // 唱える音は変化の後も鳴り続けるので、変化の音はその上に重ねる。
      playSound(changeSound, {holdsQuiet: false});
    }, quick ? 0 : changeAt);
    setTimeout(() => {
      layer.remove();
      casting = false;
    }, quick ? quickDuration : duration);
  }

  // 新しく魔法を覚えたら、メニューを開くまでスタートボタンを光らせる。
  function markNew() {
    button.classList.add('has-new');
  }
  return {markNew, cast};
})();
