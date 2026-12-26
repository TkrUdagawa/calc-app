import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBonus, speedBonus } from '../js/bonus.js';

test('speed bonuses include the exact 2, 4 and 8 second boundaries', () => {
  assert.deepEqual([0, 2000, 2001, 4000, 4001, 8000, 8001].map(speedBonus), [3, 3, 2, 2, 1, 1, 0]);
});

test('faster answers get more confetti even at the same streak', () => {
  const counts = [9000, 6000, 3000, 1000].map((ms) => {
    let time = 0;
    const bonus = createBonus({ now: () => time });
    bonus.start();
    time += ms;
    return bonus.correct().confetti;
  });
  assert.ok(counts.every((count, i) => !i || count > counts[i - 1]));
});

test('a retry is celebrated but breaks the streak and does not restart the clock', () => {
  let time = 0;
  const bonus = createBonus({ now: () => time });
  bonus.start();
  const first = bonus.correct();
  assert.equal(first.firstTry, true);
  assert.equal(first.streak, 1);
  bonus.start();
  time += 1800;
  bonus.wrong();
  bonus.wrong();
  time += 900;
  const retry = bonus.correct();
  assert.equal(retry.elapsedMs, 2700);
  assert.equal(retry.speed, 2);
  assert.equal(retry.streak, 0);
  assert.equal(retry.firstTry, false);
  assert.ok(retry.confetti > 0 && retry.confetti < first.confetti);
  bonus.start();
  assert.deepEqual(bonus.correct(), first);
});

test('streaks upgrade the train at 3, 5 and 10, with a bounded number of particles', () => {
  const bonus = createBonus({ now: () => 0 });
  let previous = 0;
  for (let i = 1; i <= 100; i++) {
    bonus.start();
    const result = bonus.correct();
    assert.equal(result.streak, i);
    assert.equal(result.level, i < 3 ? 1 : i < 5 ? 2 : i < 10 ? 3 : 4);
    if (i <= 10) assert.ok(result.confetti > previous);
    else assert.equal(result.confetti, previous);
    previous = result.confetti;
  }
  bonus.reset();
  bonus.start();
  assert.equal(bonus.correct().streak, 1);
});

test('beginner steps exclude input locks, count once per question and give no first-try bonus', () => {
  let time = 0;
  const bonus = createBonus({ now: () => time });
  bonus.start();
  for (let i = 0; i < 4; i++) {
    time += 400;
    bonus.pause();
    time += 340;
    bonus.resume();
  }
  time += 400;
  const result = bonus.correct({ assisted: true });
  assert.equal(result.elapsedMs, 2000);
  assert.equal(result.speed, 3);
  assert.equal(result.streak, 1);
  assert.equal(result.firstTry, false);
  bonus.reset();
  bonus.start();
  time += 2000;
  assert.ok(bonus.correct().confetti > result.confetti);
});
