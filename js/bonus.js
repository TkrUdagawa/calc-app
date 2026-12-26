// 正解演出専用。編成の長さやチャレンジの得点には影響させない。

// 演出全体のどの時点で花火を上げるか。描画と効果音で共用。
export const FIREWORK_TIMES = [0.12, 0.31, 0.50];

/**
 * 出題から回答までの時間を、稲妻の数 (0〜3) に変換する。
 * @param {number} elapsedMs 回答できる状態だった時間 (ミリ秒)
 * @returns {number}
 */
export function speedBonus(elapsedMs) {
  if (elapsedMs <= 2000) return 3;
  if (elapsedMs <= 4000) return 2;
  if (elapsedMs <= 8000) return 1;
  return 0;
}

// 解き直し → 青 → 赤 → 金 → 虹。ゆっくり考えても車体の色は戻らない。
function trainLevel(streak) {
  if (streak >= 10) return 4;
  if (streak >= 5) return 3;
  if (streak >= 3) return 2;
  return streak > 0 ? 1 : 0;
}

// 通常・チャレンジ・れんけつ共通。記録は1プレイ限りで、端末には保存しない。
export function createBonus({ now = () => performance.now() } = {}) {
  let streak = 0;
  let missed = false;
  let startedAt;
  let pausedAt;

  function start() {
    missed = false;
    startedAt = now();
    pausedAt = null;
  }

  // すすむボタンのロック中など、操作できない時間は引く。
  function pause() {
    pausedAt = now();
  }

  function resume() {
    if (pausedAt !== null) startedAt += now() - pausedAt;
    pausedAt = null;
  }

  function wrong() {
    missed = true;
    streak = 0;
  }

  function correct({ assisted = false } = {}) {
    const elapsedMs = now() - startedAt;
    const speed = speedBonus(elapsedMs);
    const firstTry = !assisted && !missed;
    if (!missed) streak += 1;
    // 長く遊んでも描画負荷が増え続けないよう、紙吹雪だけは10連続で頭打ち。
    const confetti = 14 + (firstTry ? 16 : 0) + speed * 8 + Math.min(streak, 10) * 5;
    return { firstTry, streak, elapsedMs, speed, level: trainLevel(streak), confetti };
  }

  function reset() {
    streak = 0;
  }

  return { start, pause, resume, wrong, correct, reset };
}
