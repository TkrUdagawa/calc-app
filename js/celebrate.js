// 正解の新幹線と紙吹雪。出題のタイマーや得点には触らない。
import { FIREWORK_TIMES } from './bonus.js';

const COLORS = ['#ffce13', '#ff4772', '#1778ff', '#00cbb0', '#ff812d', '#9751ff'];

export function createCelebration() {
  const $ = (id) => document.getElementById(id);
  const layer = $('celebrate');
  const canvas = layer.querySelector('canvas');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer, frame;

  function clear() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    layer.classList.add('hidden');
  }

  function updateCombo({ streak = 0, level = 0 } = {}) {
    $('combo').classList.toggle('hidden', streak < 2);
    $('combo').dataset.level = level;
    $('combo-count').textContent = streak;
  }

  function play(result, area, { duration = 1450, departure = false } = {}) {
    clear();
    updateCombo(result);
    const { streak, firstTry, speed, level, elapsedMs, confetti } = result;
    const top = Math.max(0, area.top);
    const bottom = Math.min(innerHeight, area.bottom);
    const y = (top + bottom) / 2;
    layer.dataset.level = level;
    layer.dataset.speed = speed;
    layer.style.setProperty('--center', y + 'px');
    // 王冠からボーナス表示まで約5em。駅名や「もどる」を避ける。
    layer.style.setProperty('--size', (bottom - top) / 5 + 'px');
    layer.style.setProperty('--duration', duration + 'ms');
    $('praise-count').textContent = streak >= 2 ? streak : '';
    $('praise-text').textContent = streak >= 2 ? 'れんぞく！' : firstTry ? 'いっぱつ！' : 'やったね！';
    $('first-try').classList.toggle('hidden', !firstTry || streak < 2);
    $('speed-bonus').classList.toggle('hidden', speed === 0);
    // 切り上げて、2.01秒が「2.0びょう」と表示されないようにする。
    $('seconds').textContent = (Math.ceil(elapsedMs / 100) / 10).toFixed(1);
    layer.classList.remove('hidden', 'finale');
    if (!reduced.matches) burst(y, duration, confetti, departure ? 4 : level);
    timer = setTimeout(clear, duration);
  }

  // 結果画面では記録を隠さず、両脇から花火を上げる。
  function finale() {
    clear();
    updateCombo();
    if (reduced.matches) return;
    layer.classList.add('finale');
    layer.classList.remove('hidden');
    burst(innerHeight / 2, 1800, 60, 4);
    timer = setTimeout(clear, 1800);
  }

  // 端末のフレームレートに依存しないよう、経過時間から直接位置を求める。
  function burst(y, duration, count, level) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = innerWidth, h = innerHeight;
    const scale = Math.min(2, devicePixelRatio);
    const unit = Math.min(w, h, 960);
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    const pieces = Array.from({ length: count }, (_, i) => {
      const angle = (i + Math.random()) / count * 2 * Math.PI;
      const radius = 0.25 + Math.random() * 0.36;
      return {
        dx: Math.cos(angle) * radius * w,
        dy: Math.sin(angle) * radius * h,
        spin: (Math.random() - 0.5) * 20,
        size: (0.009 + Math.random() * 0.012) * unit,
        color: COLORS[i % COLORS.length],
      };
    });
    const start = performance.now();
    function draw(now) {
      const t = Math.max(0, (now - start) / duration);
      ctx.clearRect(0, 0, w, h);
      if (t >= 1 || reduced.matches) return;
      const travel = 1 - (1 - t) ** 4;
      const fall = (t * t - 0.58 * t) * h;
      ctx.globalAlpha = Math.min(1, (1 - t) * 4);
      pieces.forEach(({ dx, dy, spin, size, color }, i) => {
        ctx.save();
        ctx.translate(w / 2 + dx * travel, y + dy * travel + fall);
        ctx.rotate(spin * t);
        ctx.fillStyle = color;
        if (i % 4 === 0) {
          ctx.beginPath();
          for (let j = 0; j < 10; j++) {
            const a = j * Math.PI / 5;
            const r = j % 2 ? size * 0.55 : size * 1.25;
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.fill();
        } else {
          ctx.fillRect(-size * 0.3, -size * 0.75, size * 0.6, size * 1.5);
        }
        ctx.restore();
      });
      // 3・5・10連続で花火を1組ずつ追加。
      for (let i = 0; i < level - 1; i++) {
        const progress = (t - FIREWORK_TIMES[i]) * 2.3;
        if (progress <= 0 || progress >= 1) continue;
        const offset = (0.14 + i * 0.05) * w;
        for (const x of [offset, w - offset]) {
          firework(ctx, x, y + (i % 2 ? 0.17 : -0.17) * h, unit * 0.16, progress, i);
        }
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  return { play, clear, updateCombo, finale };
}

function firework(ctx, x, y, radius, t, index) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= 1 - t * t;
  ctx.lineCap = 'round';
  ctx.lineWidth = radius * 0.05;
  for (let i = 0; i < 18; i++) {
    ctx.rotate(Math.PI / 9);
    const r = i % 2 ? radius : 0.7 * radius;
    ctx.strokeStyle = COLORS[(i % 2) + index * 2];
    ctx.beginPath();
    ctx.moveTo(r * t, 0);
    ctx.lineTo(r * (1 - (1 - t) ** 3), 0);
    ctx.stroke();
  }
  ctx.restore();
}
