// タスクバー右端の通知領域にあるスピーカーと、押すと出る音量ウィンドウ（Windows 95 の音量コントロール風）。app.js の後に読み込む。
// スピーカーを押すとウィンドウが開き、縦のつまみで音量、「ミュート」で音のオン・オフを切り替える。
// つまみを離すと、新しい音量で確認の音（sounds.volumePreview）を鳴らす。Windows 95 と同じふるまい。
// プレイヤーの設定はこのブラウザーに保存し、次に開いたときも同じ音量にする。
// 最初の状態は sound-settings.js の soundSettings.volumeControl、色と大きさは volume-control.css。
const volumeControl = (() => {
  const storageKey = 'madorica-volume';
  const button = $('#volume-button');
  const panel = $('#volume-window');
  const slider = panel.querySelector('.volume-slider');
  const muteBox = panel.querySelector('.volume-mute');
  const toUnitRange = value => Math.min(1, Math.max(0, Number(value) || 0));
  let {volume, muted} = loadSetting();

  function loadSetting() {
    const {initialVolume, initialMuted} = soundSettings.volumeControl;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) return {volume: toUnitRange(saved.volume), muted: Boolean(saved.muted)};
    } catch {}
    return {volume: toUnitRange(initialVolume), muted: Boolean(initialMuted)};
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
    button.dataset.level = muted ? 'muted' : volume === 0 ? 'off' : volume < 0.5 ? 'low' : 'high';
    const label = muted ? '音量：ミュート中' : '音量：' + percent + '%';
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  function setOpen(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) slider.focus();
  }

  button.onclick = () => setOpen(panel.hidden);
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
  // ウィンドウの外を押すか Esc で閉じる。
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) setOpen(false);
  });
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    // 通話画面（モーダル）の Esc の既定動作も止める。
    event.preventDefault();
    setOpen(false);
    button.focus();
  });

  apply();
  return {panel};
})();
