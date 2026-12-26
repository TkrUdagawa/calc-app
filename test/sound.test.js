import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIREWORK_TIMES } from '../js/bonus.js';
import { createSound } from '../js/sound.js';

// 再生時間は同梱の PCM WAV から取得。音を差し替えたときのはみ出しも検出する。
const clips = {};
for (const name of ['roll', 'link', 'whoosh', 'whistle', 'pop']) {
  const wav = readFileSync(new URL(`../sounds/${name}.wav`, import.meta.url));
  const bytes = wav.readUInt32LE(wav.indexOf('data') + 4);
  clips[name] = { name, duration: bytes / wav.readUInt32LE(28) };
}

// スピーカーを使わず、Web Audio に予約した音源と再生区間を調べる。
function recorder() {
  const notes = [];
  function source() {
    return {
      connect() {},
      start(at, offset, length) {
        this.at = at;
        if (this.buffer) this.end = at + length / this.playbackRate.value;
        notes.push(this);
      },
      stop(at) { this.end = at; },
    };
  }
  const param = () => ({
    setValueAtTime(value) { this.value = value; }, exponentialRampToValueAtTime() {},
    cancelScheduledValues() {}, setTargetAtTime() {},
  });
  const ctx = {
    currentTime: 0,
    createGain: () => ({ gain: param(), connect() {} }),
    createBufferSource: () => ({ ...source(), playbackRate: {} }),
    createOscillator: () => ({ ...source(), frequency: param() }),
  };
  const sound = createSound({ createContext: () => ctx, load: async (out) => Object.assign(out, clips) });
  const samples = (name) => notes.filter((n) => n.buffer?.name === name);
  return { ctx, sound, notes, samples };
}

test('a first try adds a flourish to the chime, and each lightning bolt adds one sparkle', async () => {
  const retry = recorder();
  retry.sound.correct({ streak: 0, speed: 0, firstTry: false });
  const first = recorder();
  first.sound.correct({ streak: 1, speed: 0, firstTry: true });
  assert.ok(retry.notes.length > 0 && first.notes.length > retry.notes.length);
  for (const speed of [0, 1, 2, 3]) {
    const { sound, notes, samples } = recorder();
    await sound.preload();
    sound.boost({ level: 1, streak: 1, speed }, { duration: 760 });
    assert.equal(notes.filter((n) => n.frequency).length, speed);
    assert.equal(samples('whoosh').length, speed ? 1 : 0);
  }
});

test('the chime rises on every success up to ten and then holds its pitch', () => {
  const pitches = Array.from({ length: 12 }, (_, streak) => {
    const { sound, notes } = recorder();
    sound.correct({ streak, firstTry: streak > 0, speed: 3 });
    return notes[0].frequency.value;
  });
  for (let i = 1; i <= 10; i++) assert.ok(pitches[i] > pitches[i - 1]);
  assert.equal(pitches[11], pitches[10]);
});

test('fireworks match the visual tiers and finish within the challenge interval', async () => {
  for (const level of [0, 1, 2, 3, 4]) {
    const { sound, notes, samples } = recorder();
    await sound.preload();
    const result = { level, streak: [0, 1, 3, 5, 10][level], speed: 3, firstTry: level > 0 };
    sound.correct(result);
    sound.boost(result, { duration: 760 });
    const times = FIREWORK_TIMES.slice(0, Math.max(0, level - 1));
    assert.deepEqual(samples('pop').map((n) => n.at), times.map((t) => t * 760 / 1000));
    assert.ok(notes.every((n) => n.end <= 0.76));
  }
});

test('train steps fit the input lock, coupling waits for landing and departures get all fireworks', async () => {
  const { sound, samples } = recorder();
  await sound.preload();
  sound.step(1);
  sound.step(2);
  assert.equal(samples('roll').length, 2);
  assert.ok(samples('roll').every((n) => n.end <= 0.34));
  sound.link(0.5);
  assert.equal(samples('link')[0].at, 0.5);
  sound.boost({ level: 1, streak: 1, speed: 0 }, { duration: 2350, departure: true });
  sound.departure();
  assert.equal(samples('pop').length, 3);
  assert.equal(samples('whistle').length, 1);
});

test('a record adds a whistle and fireworks, and stop cancels future sounds too', async () => {
  const { ctx, sound, notes, samples } = recorder();
  await sound.preload();
  sound.result(false);
  assert.equal(samples('whistle').length, 0);
  sound.result(true);
  assert.equal(samples('whistle').length, 1);
  assert.equal(samples('pop').length, 1);
  ctx.currentTime = 0.1;
  sound.stop();
  assert.ok(notes.every((n) => n.end <= ctx.currentTime + 0.02));
});

test('mute skips loading and playback, re-enabling reuses the context and decoded samples', async () => {
  let on = false, loads = 0, contexts = 0;
  const { ctx } = recorder();
  const sound = createSound({
    enabled: () => on,
    createContext: () => { contexts++; return ctx; },
    load: async (out) => { loads++; Object.assign(out, clips); },
  });
  await sound.preload();
  sound.start();
  sound.wrong();
  assert.deepEqual([loads, contexts], [0, 0]);
  on = true;
  await Promise.all([sound.preload(), sound.preload()]);
  sound.start();
  sound.wrong();
  assert.deepEqual([loads, contexts], [1, 1]);
});

test('missing samples and unsupported Web Audio do not interrupt play', async () => {
  const { ctx, notes } = recorder();
  const sound = createSound({ createContext: () => ctx, load: async () => { throw Error(); } });
  await sound.preload();
  sound.result(true);
  assert.ok(notes.length > 0 && notes.every((n) => n.frequency));
  const silent = createSound({ createContext: () => { throw Error(); } });
  silent.start();
  silent.wrong();
  silent.stop();
});
