// 電車の効果音。短い録音と Web Audio のベルを同じ時計で鳴らす。
import { FIREWORK_TIMES } from './bonus.js';

// 1問ずつ少しずつ高くする。10連続（最大で半オクターブ上）からは音域を保つ。
function chimePitch(streak) {
  return 2 ** (Math.min(streak, 10) / 20);
}

// 再生用の AudioContext はタップまで作らず、先に無音でデコードしておく。
async function loadClips(clips) {
  const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const decoder = new Decoder(1, 1, 24000);
  // 長い汽笛のダウンロード中でも、読み終えた走行音などはすぐに使える。
  await Promise.all(['roll', 'link', 'whoosh', 'whistle', 'pop'].map(async (name) => {
    try {
      const response = await fetch(new URL(`../sounds/${name}.wav`, import.meta.url));
      if (response.ok) clips[name] = await decoder.decodeAudioData(await response.arrayBuffer());
    } catch { /* 読めない音だけ省略し、ほかの音と出題は続ける */ }
  }));
}

export function createSound({
  enabled = () => true,
  createContext = () => new (window.AudioContext || window.webkitAudioContext)(),
  load = loadClips,
} = {}) {
  let ctx;
  let loading;
  const clips = {};
  const active = new Map();

  function preload() {
    if (!enabled()) return;
    if (!loading) loading = load(clips).catch(() => {});
    return loading;
  }

  function unlock() {
    if (!enabled()) return;
    try {
      if (!ctx) ctx = createContext();
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
      return ctx;
    } catch { /* Web Audio 非対応でも無音で遊べる */ }
  }

  function play(schedule) {
    const context = unlock();
    if (!context) return;
    try { schedule(context.currentTime); } catch { /* 効果音の失敗で入力を止めない */ }
  }

  // 予約済みの音も含めて管理。「やめる」や消音の後に花火が鳴り出すのを防ぐ。
  function connect(source) {
    const gain = ctx.createGain();
    source.connect(gain);
    gain.connect(ctx.destination);
    active.set(source, gain.gain);
    source.onended = () => active.delete(source);
    return gain.gain;
  }

  function stop() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [source, gain] of active) {
      try {
        const volume = gain.value;
        gain.cancelScheduledValues(t);
        gain.setValueAtTime(volume, t);
        gain.setTargetAtTime(0, t, 0.004);
        source.stop(t + 0.02);
      } catch { /* 再生開始に失敗した音も破棄する */ }
    }
    active.clear();
  }

  function clip(name, start, volume, rate = 1, length) {
    if (!clips[name]) return;
    const player = ctx.createBufferSource();
    player.buffer = clips[name];
    player.playbackRate.value = rate;
    connect(player).value = volume;
    player.start(start, 0, length ?? player.buffer.duration);
  }

  function tone(freq, start, duration, peak, endFreq) {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    const gain = connect(osc);
    gain.value = 0.0001;
    gain.setValueAtTime(0.0001, start);
    gain.exponentialRampToValueAtTime(peak, start + 0.008);
    gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.start(start);
    osc.stop(start + duration);
  }

  // タップした瞬間の「ピンポーン」。一発正解ならコインのような跳ねる音を重ねる。
  function correct({ streak, speed, firstTry }) {
    stop();
    play((t) => {
      const pitch = chimePitch(streak);
      const second = t + 0.15 - speed * 0.02;
      tone(1318.5 * pitch, t, 0.16, 0.12);
      tone(1046.5 * pitch, second, 0.45, 0.13);
      if (firstTry) {
        tone(840 * pitch, t + 0.025, 0.1, 0.085, 1740 * pitch);
        tone(2093 * pitch, second, 0.22, 0.048);
      }
    });
  }

  // 新幹線の登場と同時に開始。稲妻1本につき1粒のきらめき。
  function boost({ speed, level, streak }, { duration, departure = false }) {
    play((t) => {
      if (speed) clip('whoosh', t, 0.065 + speed * 0.022, 1.05 + speed * 0.25);
      for (let i = 0; i < speed; i++) {
        tone(1580 * 1.22 ** i, t + 0.19 + i * 0.055, 0.17, 0.061);
      }
      // 赤・金・虹で1〜3発。後の花火ほど短くして、760msのチャレンジにも収める。
      const fireworks = departure ? FIREWORK_TIMES.length : level - 1;
      for (let i = 0; i < fireworks; i++) {
        const at = t + FIREWORK_TIMES[i] * duration / 1000;
        clip('pop', at, 0.235, [1, 1.35, 1.8][i]);
        if (i === 1) {
          const bell = 660 * chimePitch(streak);
          tone(bell, at + 0.07, 0.38, 0.10, bell * 2);
        }
        if (i === 2) {
          tone(990, at + 0.05, 0.31, 0.10, 2970);
          tone(2480, at + 0.16, 0.18, 0.064);
        }
      }
    });
  }

  function wrong() {
    stop();
    play((t) => tone(470, t, 0.18, 0.085, 185));
  }

  function departure() {
    play((t) => {
      clip('whistle', t + 0.1, 0.21, 1.12);
      clip('whoosh', t + 0.28, 0.25);
    });
  }

  function result(isRecord) {
    stop();
    play((t) => {
      tone(830, t, 0.38, 0.1);
      tone(1245, t + 0.12, 0.48, 0.085);
      if (isRecord) {
        clip('whistle', t + 0.22, 0.19);
        clip('pop', t + 0.9, 0.28);
      }
    });
  }

  return {
    preload, unlock, stop, correct, boost, wrong, departure, result,
    step: (n) => play((t) => clip('roll', t, 0.29, n % 2 ? 1 : 1.1)),
    link: (delay = 0) => play((t) => clip('link', t + delay, 0.29)),
    start: () => play((t) => clip('whistle', t, 0.23, 1.12, 0.25)),
  };
}
