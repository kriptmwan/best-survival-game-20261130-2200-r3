// hud.js — the HUD, drawn in the same chunky art as the world: big bars, big numbers,
// readable at thumbnail size. Health / hunger / thirst, inventory, tide meter, day,
// build menu with costs, and the objective line.
import { clamp } from './util.js';
import { BUILD_MENU } from './craft.js';
import { tideHeight, tideLabel, clockLabel, isNight } from './tide.js';

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,20,18,0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#0d2b26';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${value}`, x + 6, y + h - 5);
  ctx.restore();
}

export function drawHud(ctx, s) {
  const { player: p, clock, world, buildOpen, buildMsg } = s;
  ctx.save();
  // --- top-left vitals ---
  bar(ctx, 18, 16, 240, 20, p.health / 100, p.health < 30 ? '#e23b2e' : '#3ecf6e', 'HP', Math.ceil(p.health));
  bar(ctx, 18, 42, 240, 20, p.hunger / 100, p.hunger < 30 ? '#e2a63b' : '#f2c14e', 'FOOD', Math.ceil(p.hunger));
  bar(ctx, 18, 68, 240, 20, p.thirst / 100, p.thirst < 30 ? '#3ba7e2' : '#4ec3f2', 'WATER', Math.ceil(p.thirst));
  // --- top-center objective ---
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(`SURVIVE TO DAWN OF DAY 6 — ${clockLabel(clock)}`, 640, 30);
  // --- top-right tide meter ---
  const th = tideHeight(clock);
  ctx.fillStyle = 'rgba(8,20,18,0.72)';
  ctx.fillRect(1000, 14, 262, 52);
  ctx.fillStyle = '#123f3a';
  ctx.fillRect(1012, 30, 238, 14);
  ctx.fillStyle = th > 0.62 ? '#ff5a3c' : '#2ec8d8';
  ctx.fillRect(1012, 30, 238 * th, 14);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`TIDE ${tideLabel(clock)}`, 1012, 58);
  ctx.textAlign = 'right';
  ctx.fillText(isNight(clock) ? 'NIGHT' : 'DAY', 1250, 58);
  // --- bottom-left inventory (chunky slots) ---
  const inv = [
    ['WOOD', p.wood, '#c98f4e'],
    ['CRAB', p.crab, '#e2603c'],
    ['SHELL', p.shell, '#f2e3c9'],
    ['COOKED', p.cooked, '#f2a54e'],
    ['WATER', p.water, '#4ec3f2'],
  ];
  let ix = 18;
  for (const [name, n, color] of inv) {
    ctx.fillStyle = 'rgba(8,20,18,0.72)';
    ctx.fillRect(ix - 2, 668 - 2, 86, 40);
    ctx.fillStyle = color;
    ctx.fillRect(ix, 668, 10, 36);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(name, ix + 16, 684);
    ctx.font = 'bold 18px monospace';
    ctx.fillText(String(n), ix + 16, 702);
    ix += 94;
  }
  // --- bottom-right controls hint ---
  ctx.textAlign = 'right';
  ctx.font = '12px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD move · CLICK swing · walk onto nodes to gather · B build · Q eat · F drink', 1262, 700);
  // --- build menu ---
  if (buildOpen) {
    ctx.fillStyle = 'rgba(8,20,18,0.88)';
    ctx.fillRect(340, 440, 600, 210);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('BUILD — wood is scarce. Every plank spent here is not spent elsewhere.', 360, 466);
    BUILD_MENU.forEach((item, i) => {
      const y = 490 + i * 24;
      const afford = p.wood >= item.cost;
      ctx.fillStyle = afford ? '#fff' : '#8a6f6f';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`[${item.key}] ${item.label} — ${item.cost} wood`, 360, y);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '13px monospace';
      ctx.fillText(item.desc, 640, y);
    });
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`You hold ${p.wood} wood.`, 360, 638);
  }
  if (buildMsg) {
    ctx.fillStyle = '#ffb0a0';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(buildMsg, 640, 420);
  }
  ctx.restore();
}
