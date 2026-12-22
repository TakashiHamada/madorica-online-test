// タスクバー右端の通知領域にあるスピーカーと、押すと出る音量ウィンドウ（Windows 95 の音量コントロール風）。
// 縦のつまみで音量、「ミュート」で音のオン・オフを切り替える。
// つまみを離すと、新しい音量で確認の音（sounds.volumePreview）を鳴らす。Windows 95 と同じふるまい。
// プレイヤーの設定はこのブラウザーに保存し、次に開いたときも同じ音量にする。
// 保存した設定がない（初めて開いた）ときは、音が鳴ることを知らせる吹き出しをスピーカーの上に出す。
// 最初の状態は sound-settings.js の soundSettings.volumeControl、色と大きさは volume-control.css。
(() => {
  const storageKey = 'madorica-volume';
  const button = $('#volume-button');
  const speaker = button.querySelector('[data-icon="speaker"]');
  const panel = $('#volume-window');
  const slider = panel.querySelector('.volume-slider');
  const muteBox = panel.querySelector('.volume-mute');
  const notice = $('#volume-notice');
  const {initialVolume, initialMuted} = soundSettings.volumeControl;
  const saved = loadSetting();
  let volume = toUnitRange(saved ? saved.volume : initialVolume);
  let muted = Boolean(saved ? saved.muted : initialMuted);

  // 保存した設定。まだないか、保存を使えないブラウザー（プライベートモードなど）では null。
  function loadSetting() {
    try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; }
  }
  function saveSetting() {
    try { localStorage.setItem(storageKey, JSON.stringify({volume, muted})); } catch {}
  }
  // 音の出口と、スピーカーの絵・つまみ・チェックを今の設定にそろえる。
  function apply() {
    setOutputLevel(muted ? 0 : volume);
    const percent = Math.round(volume * 100);
    slider.value = percent;
    slider.setAttribute('aria-valuetext', percent + '%');
    muteBox.checked = muted;
    // スピーカーの絵：ミュートは赤い禁止マーク、音量0は波なし、半分未満は波1本、それ以上は波2本。
    const level = muted ? 'muted' : volume === 0 ? 'off' : volume < 0.5 ? 'low' : 'high';
    if (speaker.dataset.level !== level) {
      speaker.dataset.level = level;
      if (speaker.firstChild) drawIcon(speaker); // 初回は app.js の drawIcons で描く。
    }
    const label = muted ? '音量：ミュート中' : '音量：' + percent + '%';
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  // ---- 音量ウィンドウ ----
  osbarPopup(button, panel, open => {
    if (!open) return;
    closeNotice();
    slider.focus();
  }, {closesOutside: true});
  slider.addEventListener('input', () => {
    volume = toUnitRange(slider.value / 100);
    // つまみを動かしたら、ミュートは解く（音を聞きたくて動かしているため）。
    muted = false;
    apply();
  });
  // つまみを離したときだけ確認の音を鳴らして保存する（動かしている間に何度も鳴らさない）。
  slider.addEventListener('change', () => {
    saveSetting();
    playSound('volumePreview');
  });
  muteBox.addEventListener('change', () => {
    muted = muteBox.checked;
    apply();
    saveSetting();
  });

  // ---- 初めて開いたときの吹き出し ----
  // 閉じるときに今の設定を保存する（保存があれば、次に開いたときは出さない）。
  function closeNotice() {
    if (notice.hidden) return;
    notice.hidden = true;
    saveSetting();
  }
  for (const choice of notice.querySelectorAll('[data-sound]')) {
    choice.onclick = () => {
      muted = choice.dataset.sound === 'off';
      apply();
      closeNotice();
    };
  }
  // ヒントは同じ場所に開くので、重ならないよう吹き出しを閉じる。
  $('#hint-button').addEventListener('click', closeNotice);

  apply();
  notice.hidden = Boolean(saved);
})();
