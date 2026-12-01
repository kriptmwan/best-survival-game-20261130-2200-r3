// feel.js — game feel: floating numbers, particles, screen shake, hit flashes.
// Every pickup, hit and hurt reads instantly, in the world, not in a log.
export function makeFeel() {
  return { floats: [], parts: [], shake: 0, shakeX: 0, shakeY: 0, flashRed: 0 };
}

export function addFloat(feel, x, y, text, color) {
  feel.floats.push({ x, y, text, color: color ?? '#fff', t: 0, life: 1.1 });
}
export function burst(feel, x, y, color, n, speed) {
  for (let i = 0; i < (n ?? 10); i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (speed ?? 90) * (0.4 + Math.random() * 0.8);
    feel.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, t: 0, life: 0.5 + Math.random() * 0.4, color, size: 2 + Math.random() * 3 });
  }
}
export function addShake(feel, amt) { feel.shake = Math.max(feel.shake, amt); }
export function addFlash(feel) { feel.flashRed = 0.25; }

export function tickFeel(feel, dt) {
  for (const f of feel.floats) { f.t += dt; f.y -= 34 * dt; }
  feel.floats = feel.floats.filter((f) => f.t < f.life);
  for (const p of feel.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; }
  feel.parts = feel.parts.filter((p) => p.t < p.life);
  feel.flashRed = Math.max(0, feel.flashRed - dt);
  if (feel.shake > 0) {
    feel.shake = Math.max(0, feel.shake - dt * 22);
    feel.shakeX = (Math.random() - 0.5) * feel.shake;
    feel.shakeY = (Math.random() - 0.5) * feel.shake;
  } else { feel.shakeX = 0; feel.shakeY = 0; }
}

export function drawFeel(ctx, feel) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px monospace';
  for (const f of feel.floats) {
    ctx.globalAlpha = 1 - f.t / f.life;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  for (const p of feel.parts) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.restore();
  if (feel.flashRed > 0) {
    ctx.save();
    ctx.globalAlpha = feel.flashRed * 0.9;
    ctx.fillStyle = '#ff2a1a';
    ctx.fillRect(-400, -400, 2080, 1520);
    ctx.restore();
  }
}
