// render.js — draws the world: lagoon, mudflats, mangrove ridge, tide water,
// buildings, nodes, player, Drowned, rain, and the day-night light.
// Palette: teal lagoon, amber dusk, magenta night, cyan bioluminescence.
import { clamp, lerp } from './util.js';
import { groundHeight, waterDepth, ISLET_X, ISLET_Y, ISLET_R, ISLET2_X, ISLET2_Y, ISLET2_R } from './world.js';
import { tideHeight, isNight, daylight } from './tide.js';
import { drawFeel } from './feel.js';

function skyColors(clock) {
  const dl = daylight(clock); // 1 dawn -> 0 dusk -> 1 dawn
  if (!isNight(clock)) {
    // Day: warm teal water, amber sand; dusk turns amber.
    const dusk = 1 - dl;
    return {
      water: `rgb(${Math.round(lerp(23, 46, dusk))},${Math.round(lerp(122, 90, dusk))},${Math.round(lerp(110, 96, dusk))})`,
      deep: `rgb(${Math.round(lerp(13, 30, dusk))},${Math.round(lerp(84, 60, dusk))},${Math.round(lerp(78, 70, dusk))})`,
      sand: `rgb(${Math.round(lerp(201, 214, dusk))},${Math.round(lerp(168, 140, dusk))},${Math.round(lerp(106, 84, dusk))})`,
      mud: `rgb(${Math.round(lerp(150, 168, dusk))},${Math.round(lerp(116, 96, dusk))},${Math.round(lerp(74, 60, dusk))})`,
      ridge: `rgb(${Math.round(lerp(28, 52, dusk))},${Math.round(lerp(74, 66, dusk))},${Math.round(lerp(48, 44, dusk))})`,
      night: 0,
    };
  }
  // Night: magenta-dark water, cyan glow accents.
  return {
    water: 'rgb(24,44,74)', deep: 'rgb(14,26,52)', sand: 'rgb(74,62,72)',
    mud: 'rgb(58,48,60)', ridge: 'rgb(16,34,30)', night: dl,
  };
}

export function drawWorld(ctx, s) {
  const { world, clock, player, drowned, feel } = s;
  const c = skyColors(clock);
  const tide = tideHeight(clock);
  // --- lagoon base ---
  ctx.fillStyle = c.deep;
  ctx.fillRect(0, 0, 1280, 720);
  // --- islets: sand ring, mud flats, mangrove ridge ---
  for (const [cx, cy, r] of [[ISLET_X, ISLET_Y, ISLET_R], [ISLET2_X, ISLET2_Y, ISLET2_R]]) {
    ctx.fillStyle = c.sand;
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.mud;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.72, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.ridge;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.42, r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  }
  // --- high-water mark: stranded debris ring (why the platform matters) ---
  ctx.fillStyle = '#e8d9a8';
  for (const d of world.debris) {
    ctx.fillRect(d.x, d.y, d.k === 0 ? 7 : 4, 3);
  }
  // --- tide water over the flats: only when the tide is actually in ---
  // At low tide the flats are dry sand/mud; water creeps in as the tide rises.
  if (tide > 0.3) {
    const f = (tide - 0.3) / 0.7; // 0 at first flood .. 1 at high tide
    ctx.fillStyle = c.water;
    ctx.globalAlpha = 0.3 + f * 0.45;
    ctx.beginPath();
    ctx.ellipse(ISLET_X, ISLET_Y, ISLET_R * (0.55 + f * 0.45), ISLET_R * 0.82 * (0.55 + f * 0.45), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ISLET2_X, ISLET2_Y, ISLET2_R * (0.55 + f * 0.45), ISLET2_R * 0.8 * (0.55 + f * 0.45), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // waterline shimmer
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(ISLET_X, ISLET_Y, ISLET_R * (0.55 + f * 0.45), ISLET_R * 0.82 * (0.55 + f * 0.45), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // --- mangrove trees (dark silhouettes with amber crowns by day) ---
  for (const t of world.trees) {
    ctx.fillStyle = '#0d241c';
    ctx.fillRect(t.x - 2, t.y - 6, 4, 14);
    ctx.fillStyle = isNight(clock) ? '#123527' : '#2e6b3a';
    ctx.beginPath(); ctx.arc(t.x, t.y - 10, 11 * t.s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isNight(clock) ? '#0f2a22' : '#3f8a4a';
    ctx.beginPath(); ctx.arc(t.x - 4, t.y - 13, 6 * t.s, 0, Math.PI * 2); ctx.fill();
  }
  // --- resource nodes ---
  for (const n of world.nodes) {
    if (!n.alive) continue;
    if (n.kind === 'wood') {
      ctx.fillStyle = '#8a5a28';
      ctx.fillRect(n.x - 9, n.y - 3, 18, 6);
      ctx.fillStyle = '#c98f4e';
      ctx.fillRect(n.x - 9, n.y - 3, 18, 2);
    } else if (n.kind === 'shell') {
      ctx.fillStyle = '#f2e3c9';
      ctx.beginPath(); ctx.arc(n.x, n.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d8a0b0';
      ctx.beginPath(); ctx.arc(n.x, n.y, 3, 0, Math.PI * 2); ctx.fill();
    } else {
      // crab: red-orange, legs
      ctx.fillStyle = '#e2603c';
      ctx.beginPath(); ctx.ellipse(n.x, n.y, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8a5c';
      ctx.fillRect(n.x - 11, n.y - 2, 4, 3);
      ctx.fillRect(n.x + 7, n.y - 2, 4, 3);
    }
  }
  // --- buildings ---
  for (const b of world.buildings) {
    if (b.kind === 'platform') {
      ctx.fillStyle = '#6b4a22';
      ctx.fillRect(b.x - 46, b.y - 34, 92, 68);
      ctx.fillStyle = '#a87a42';
      for (let i = -2; i <= 2; i++) ctx.fillRect(b.x - 46 + (i + 2) * 18 + 2, b.y - 34, 14, 68);
      ctx.fillStyle = '#4a3014';
      ctx.fillRect(b.x - 42, b.y + 30, 6, 16); ctx.fillRect(b.x + 36, b.y + 30, 6, 16);
    } else if (b.kind === 'palisade') {
      ctx.fillStyle = '#7a5a30';
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(b.x + i * 11 - 3, b.y - 22, 7, 44);
        ctx.beginPath(); ctx.moveTo(b.x + i * 11 - 3, b.y - 22); ctx.lineTo(b.x + i * 11, b.y - 30); ctx.lineTo(b.x + i * 11 + 4, b.y - 22); ctx.fill();
      }
    } else if (b.kind === 'torch') {
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(b.x - 3, b.y - 4, 6, 22);
      const fl = 8 + Math.sin(clock.t * 9 + b.x) * 2;
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.arc(b.x, b.y - 8, fl, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5a1a';
      ctx.beginPath(); ctx.arc(b.x, b.y - 8, fl * 0.55, 0, Math.PI * 2); ctx.fill();
      // torch light pool
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.arc(b.x, b.y, 90, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (b.kind === 'cookfire') {
      ctx.fillStyle = '#5a5a5a';
      ctx.beginPath(); ctx.arc(b.x, b.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.arc(b.x, b.y - 4, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5a1a';
      ctx.beginPath(); ctx.arc(b.x, b.y - 4, 4, 0, Math.PI * 2); ctx.fill();
    } else if (b.kind === 'barrel') {
      ctx.fillStyle = '#7a4a22';
      ctx.fillRect(b.x - 12, b.y - 14, 24, 28);
      ctx.fillStyle = '#2ec8d8';
      ctx.fillRect(b.x - 10, b.y - 12, 20, 4 + b.water * 3);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.floor(b.water)}/5`, b.x, b.y - 20);
    } else if (b.kind === 'raft') {
      ctx.fillStyle = '#8a5a28';
      ctx.fillRect(b.x - 34, b.y - 16, 68, 32);
      ctx.fillStyle = '#c98f4e';
      ctx.fillRect(b.x - 34, b.y - 16, 68, 6);
      ctx.fillStyle = '#f2e3c9';
      ctx.fillRect(b.x - 2, b.y - 34, 4, 20);
      ctx.beginPath(); ctx.moveTo(b.x - 2, b.y - 34); ctx.lineTo(b.x + 16, b.y - 14); ctx.lineTo(b.x - 2, b.y - 14); ctx.fill();
    }
  }
  // --- Drowned: pale cyan glow, dark bodies, red wind-up flash ---
  for (const e of drowned.list) {
    const sink = e.state === 'sink' ? Math.max(0, 1 - e.t / 1.2) : e.state === 'rise' ? Math.min(1, e.t / 0.8) : 1;
    ctx.save();
    ctx.globalAlpha = sink;
    ctx.fillStyle = 'rgba(57,245,208,0.35)';
    ctx.beginPath(); ctx.arc(e.x, e.y, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.state === 'windup' ? '#ff2a1a' : '#0e2a28';
    ctx.beginPath(); ctx.ellipse(e.x, e.y, 15, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#39f5d0';
    ctx.beginPath(); ctx.arc(e.x - 5, e.y - 4, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x + 5, e.y - 4, 3, 0, Math.PI * 2); ctx.fill();
    if (e.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y, 16, 19, 0, 0, Math.PI * 2); ctx.fill();
    }
    // hp pips
    ctx.fillStyle = '#39f5d0';
    for (let i = 0; i < e.hp; i++) ctx.fillRect(e.x - 12 + i * 9, e.y - 28, 6, 4);
    ctx.restore();
  }
  // --- player: orange-shirt castaway, straw hat, driftwood club ---
  drawPlayer(ctx, player, clock);
  // --- rain ---
  if (clock.rain > 0) {
    ctx.strokeStyle = 'rgba(180,220,255,0.5)';
    ctx.beginPath();
    for (let i = 0; i < 60; i++) {
      const rx = (i * 137 + clock.t * 300) % 1280;
      const ry = (i * 89 + clock.t * 520) % 720;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 12);
    }
    ctx.stroke();
  }
  // --- night darkness with torch/player light (world-space rect: camera is zoomed) ---
  if (isNight(clock)) {
    ctx.fillStyle = `rgba(16,8,32,${0.32 + c.night * 0.08})`;
    ctx.fillRect(-400, -400, 2080, 1520);
    // light pool around the player
    const g = ctx.createRadialGradient(player.x, player.y, 40, player.x, player.y, 170);
    g.addColorStop(0, 'rgba(255,176,46,0.20)');
    g.addColorStop(1, 'rgba(255,176,46,0)');
    ctx.fillStyle = g;
    ctx.fillRect(player.x - 170, player.y - 170, 340, 340);
  }
  drawFeel(ctx, feel);
}

function drawPlayer(ctx, p, clock) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.hurt > 0) ctx.globalAlpha = 0.6 + Math.sin(clock.t * 40) * 0.3;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // legs
  const step = Math.sin(p.steps) * 4;
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(-7, 2 + step, 5, 10);
  ctx.fillRect(2, 2 - step, 5, 10);
  // body: orange shirt, strong silhouette
  ctx.fillStyle = '#e2603c';
  ctx.beginPath(); ctx.ellipse(0, -2, 12, 13, 0, 0, Math.PI * 2); ctx.fill();
  // head + straw hat
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(0, -18, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8b25e';
  ctx.beginPath(); ctx.ellipse(0, -21, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8934a';
  ctx.beginPath(); ctx.arc(0, -22, 6, Math.PI, 0); ctx.fill();
  // club swing arc
  if (p.swing > 0) {
    const prog = 1 - p.swing / 0.22;
    const a0 = -1.4 + prog * 2.6;
    ctx.strokeStyle = '#c98f4e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -4, 30, p.facing > 0 ? a0 - 0.5 : Math.PI - a0 - 0.5, p.facing > 0 ? a0 + 0.5 : Math.PI - a0 + 0.5);
    ctx.stroke();
    ctx.lineWidth = 1;
  } else {
    // club held
    ctx.strokeStyle = '#c98f4e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.facing * 10, -2);
    ctx.lineTo(p.facing * 20, 8);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  // gathering progress ring
  if (p.gatherT > 0) {
    ctx.strokeStyle = '#ffe9b0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -30, 12, -Math.PI / 2, -Math.PI / 2 + (1 - p.gatherT / 0.9) * Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.restore();
}
