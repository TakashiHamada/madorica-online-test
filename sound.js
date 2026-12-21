// 効果音と音楽を鳴らす。どの場面でどの音源をどの音量で鳴らすかは sound-settings.js の soundSettings。
// ブラウザーは操作の前に音を出せないため、最初の操作で再生環境を作り、そこで全部の音源を読み込む。
// 読み込みが済んでいない音は鳴らさない（遅れて鳴ると操作とずれるため）。
let audio;
const soundBuffers = new Map();
// 効果音が鳴り終わる時刻。それまでは、受信音を重ねない。
let quietUntil = 0;
// 流している曲（playSound が返す {source, gain}）。
let music = null;
// すべての音が最後に通る出口。タスクバーの音量（volume-control.js）をここに掛ける。0 で無音、1 で最大。
let outputGain = null;
let outputLevel = 1;

// 音量などを 0〜1 に収める。数として読めない値は 0 にする。
const toUnitRange = value => Math.min(1, Math.max(0, Number(value) || 0));

function setOutputLevel(level) {
  outputLevel = level;
  // 鳴っている曲の音量もその場で変わる。急に変えるとプツッと鳴るため、ごく短くなめらかに変える。
  if (outputGain) outputGain.gain.setTargetAtTime(level, audio.currentTime, 0.015);
}
function enableAudio() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  if (!audio) {
    audio = new AudioEngine();
    outputGain = audio.createGain();
    outputGain.gain.value = outputLevel;
    outputGain.connect(audio.destination);
    loadSounds();
  }
  if (audio.state === 'suspended') audio.resume();
}
for (const type of ['pointerdown', 'keydown', 'click']) document.addEventListener(type, enableAudio, true);

function loadSounds() {
  const sounds = [...Object.values(soundSettings.sounds), ...Object.values(soundSettings.spellChangeSounds)];
  for (const file of new Set(sounds.map(sound => sound?.file).filter(Boolean))) {
    fetch(file)
      .then(response => response.arrayBuffer())
      .then(data => audio.decodeAudioData(data))
      .then(buffer => soundBuffers.set(file, buffer))
      .catch(() => console.warn('効果音を読み込めませんでした: ' + file));
  }
}

// 音を1回鳴らす。sound は soundSettings.sounds の名前か、{file, volume}。鳴らした音の再生と音量の部品を返す。
// yields: 他の音が鳴っている間は鳴らさない。holdsQuiet: 鳴っている間、yields の音を止める。
function playSound(sound, {yields = false, holdsQuiet = true} = {}) {
  const {file, volume} = (typeof sound === 'string' ? soundSettings.sounds[sound] : sound) ?? {};
  const buffer = soundBuffers.get(file);
  if (!audio || !buffer || !volume) return null;
  const start = audio.currentTime;
  if (yields && start < quietUntil) return null;
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.value = toUnitRange(volume) * toUnitRange(soundSettings.masterVolume);
  source.connect(gain).connect(outputGain);
  source.start(start);
  if (holdsQuiet) quietUntil = Math.max(quietUntil, start + buffer.duration);
  return {source, gain};
}

// 曲は1つだけ流す。止めるときはフェードアウトする。
function playMusic(name) {
  stopMusic();
  music = playSound(name, {holdsQuiet: false});
}
function stopMusic() {
  if (!music) return;
  const {source, gain} = music;
  const end = audio.currentTime + soundSettings.musicFadeOut;
  gain.gain.setValueAtTime(gain.gain.value, audio.currentTime);
  gain.gain.linearRampToValueAtTime(0, end);
  source.stop(end);
  music = null;
}
