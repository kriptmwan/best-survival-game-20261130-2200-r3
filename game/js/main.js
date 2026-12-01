// main.js — TIDEBOUND entry point: game loop, input, state machine, screenshot staging.
// A castaway survives 5 days on a tidal mangrove islet. Wood is the bottleneck:
// platform 8, palisade 6, torch 3, cookfire 5, barrel 4, raft 12 (day 3+).
// ~12 driftwood wash up per day — day 1 forces a platform-vs-palisade choice.
import { makeClock, tickClock, isNight, tideHeight, DAY_TOTAL, TOTAL_DAYS, clockLabel } from './tide.js';
import { makeWorld, spawnDayNodes, COSTS } from './world.js';
import { makePlayer, bindKeys, key, tickPlayer, trySwing, tickGather, eat, drink } from './player.js';
import { makeDrowned, tickDrowned, clubHit, tonightCount, spawnDrowned } from './drowned.js';
import { BUILD_MENU, build, tickCook, tickBarrels } from './craft.js';
import { makeFeel, addFloat, burst, addShake, addFlash, tickFeel } from './feel.js';
import { makeAudio, enableAudio, playSfx } from './audio.js';
import { drawHud } from './hud.js';
import { drawWorld } from './render.js';
import { clamp } from './util.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const debugEl = document.getElementById('debug');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') ?? null;
const SEED = parseInt(params.get('seed') ?? '7', 10);
// Camera: 1.5x zoom following the player, so the character reads at thumbnail
// size and danger enters the frame before it reaches the player.
const ZOOM = 1.5;
function camCenter(p) {
  return {
    x: clamp(p.x, 1280 / ZOOM / 2, 1280 - 1280 / ZOOM / 2),
    y: clamp(p.y, 720 / ZOOM / 2, 720 - 720 / ZOOM / 2),
  };
}

const errors = [];
addEventListener('error', (e) => errors.push(String(e.message ?? e.error)));

function newGame() {
  const clock = makeClock();
  const world = makeWorld(SEED);
  const player = makePlayer();
  const drowned = makeDrowned();
  const feel = makeFeel();
  const audio = makeAudio();
  return {
    state: SHOT ? 'play' : 'title',
    clock, world, player, drowned, feel, audio,
    buildOpen: false, buildMsg: '', buildMsgT: 0,
    mouse: { x: 640, y: 360, down: false },
    lastDay: 1, testT: 0, testDone: false, testLen: parseFloat(params.get('testlen') ?? '40'),
    autopilot: SHOT === 'test',
  };
}

let s = newGame();
bindKeys();
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  const sx = ((e.clientX - r.left) / r.width) * 1280;
  const sy = ((e.clientY - r.top) / r.height) * 720;
  const cam = camCenter(s.player);
  s.mouse.x = (sx - 640) / ZOOM + cam.x;
  s.mouse.y = (sy - 360) / ZOOM + cam.y;
});
canvas.addEventListener('mousedown', (e) => {
  enableAudio(s.audio);
  if (s.state === 'title') { s.state = 'play'; playSfx(s.audio, 'dawn'); return; }
  if (s.state === 'dead' || s.state === 'won') { s = newGame(); return; }
  if (s.state !== 'play') return;
  if (trySwing(s.player, s.mouse.x, s.mouse.y)) {
    playSfx(s.audio, 'swing');
    const hits = clubHit(s.drowned, s.player, []);
    if (hits > 0) {
      playSfx(s.audio, hits >= 2 ? 'kill' : 'hit');
      addShake(s.feel, 5);
      addFloat(s.feel, s.player.x + s.player.facing * 40, s.player.y - 30, `-${hits * 1} HP`, '#ffe9b0');
    }
  }
});
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (s.state !== 'play') return;
  if (k === 'b') { s.buildOpen = !s.buildOpen; return; }
  if (k === 'q') {
    const r = eat(s.player);
    if (r) {
      playSfx(s.audio, 'eat');
      addFloat(s.feel, s.player.x, s.player.y - 34, r.hp ? `ate ${r.what} ${r.hp} HP` : `ate ${r.what} +${r.hunger} food`, r.hp ? '#ff8a7a' : '#8aff9a');
      if (r.hp) addShake(s.feel, 4);
    }
    return;
  }
  if (k === 'f') {
    const r = drink(s.player, s.world);
    if (r) {
      playSfx(s.audio, 'drink');
      addFloat(s.feel, s.player.x, s.player.y - 34, r.hp ? `drank ${r.what} ${r.hp} HP` : `drank ${r.what} +${r.thirst} water`, r.hp ? '#ff8a7a' : '#8aff9a');
      if (r.hp) addShake(s.feel, 4);
    }
    return;
  }
  if (s.buildOpen) {
    const item = BUILD_MENU.find((b) => b.key === k);
    if (item) {
      const ev = [];
      const { built, why } = build(s.player, s.world, s.clock.day, item, ev);
      if (built) {
        playSfx(s.audio, 'build');
        burst(s.feel, built.x, built.y, '#f2c14e', 14, 110);
        addFloat(s.feel, built.x, built.y - 30, `${item.label} built!`, '#ffe9b0');
        s.buildMsg = '';
      } else {
        s.buildMsg = why; s.buildMsgT = 2.5;
      }
    }
  }
});

// ---- staged scenes for the four screenshots (real game state, live simulation) ----
function stageShot() {
  const { clock, world, player, drowned, feel } = s;
  const place = (x, y) => { player.x = x; player.y = y; };
  // Keep the day-change detector quiet: the staged clock already IS that day.
  const syncDay = () => { s.lastDay = 1 + Math.floor(clock.t / DAY_TOTAL); };
  if (SHOT === 'day') {
    // Day 1 morning, low tide: gathering driftwood on the mudflat.
    clock.t = 8; syncDay(); place(560, 470);
    player.wood = 2; player.crab = 1;
    player.gatherT = 0.45; player.gatherTarget = world.nodes.find((n) => n.kind === 'wood' && n.alive);
  } else if (SHOT === 'night') {
    // Night 2, high tide: Drowned at the torch, one mid-telegraph, palisade breached.
    clock.t = 195; syncDay(); world.day = 2;
    spawnDayNodes(world, 2);
    world.buildings.push(
      { kind: 'platform', x: 430, y: 330, hp: 99, water: 0 },
      { kind: 'palisade', x: 380, y: 300, hp: 4, water: 0 },
      { kind: 'palisade', x: 380, y: 340, hp: 4, water: 0 },
      { kind: 'torch', x: 470, y: 300, hp: 99, water: 0 },
    );
    place(430, 330);
    player.health = 64; player.hunger = 41; player.thirst = 38; player.wood = 3;
    // One Drowned mid-windup (red telegraph) right at the player…
    spawnDrowned(drowned, world, clock, 500, 330);
    drowned.list[0].state = 'windup'; drowned.list[0].windup = 0.45;
    // …one already past the palisade gap, one rising out of the water.
    spawnDrowned(drowned, world, clock, 400, 360);
    drowned.list[1].state = 'hunt';
    spawnDrowned(drowned, world, clock, 640, 520);
    drowned.list[2].state = 'rise'; drowned.list[2].t = 0.4;
    addFloat(feel, 520, 290, '-12', '#ff6a5a');
    addFloat(feel, 400, 400, '-6 HP brackish', '#ff8a7a');
    burst(feel, 500, 330, '#39f5d0', 8, 70);
  } else if (SHOT === 'build') {
    // Day 2 late afternoon, low tide: build menu open, 4 wood — cannot afford the
    // 8-wood platform yet. One platform already built, palisade behind it.
    clock.t = 150; syncDay(); world.day = 2;
    spawnDayNodes(world, 2);
    world.buildings.push(
      { kind: 'platform', x: 430, y: 330, hp: 99, water: 0 },
      { kind: 'palisade', x: 380, y: 300, hp: 4, water: 0 },
      { kind: 'cookfire', x: 500, y: 380, hp: 99, water: 0 },
    );
    place(470, 360);
    player.wood = 4; player.crab = 2; player.shell = 3;
    s.buildOpen = true;
  } else if (SHOT === 'lowtide') {
    // Day 3 morning, low tide + rain: barrel catching rain, raft at the shore,
    // shellfish gathering on the exposed flat.
    clock.t = 240; syncDay(); world.day = 3;
    spawnDayNodes(world, 2); spawnDayNodes(world, 3);
    world.raftBuilt = true;
    world.buildings.push(
      { kind: 'barrel', x: 360, y: 300, hp: 99, water: 3 },
      { kind: 'raft', x: 760, y: 560, hp: 99, water: 0 },
      { kind: 'platform', x: 430, y: 330, hp: 99, water: 0 },
    );
    clock.rain = 6; clock.rainTimer = 6;
    place(560, 500);
    player.wood = 6; player.crab = 2; player.shell = 1; player.cooked = 1;
    player.gatherT = 0.5; player.gatherTarget = world.nodes.find((n) => n.kind === 'shell' && n.alive);
  }
}
if (SHOT && SHOT !== 'test') stageShot();

// ---- autopilot smoke test (?shot=test): plays 40s, reports into #debug ----
function autopilot(dt) {
  const { player, world, clock, drowned } = s;
  // Gather nearest node, build platform at 8 wood, eat/drink when low, swing at Drowned.
  let target = null, bd = 1e9;
  for (const n of world.nodes) {
    if (!n.alive) continue;
    const d = Math.hypot(n.x - player.x, n.y - player.y);
    if (d < bd) { bd = d; target = n; }
  }
  let dx = 0, dy = 0;
  if (target) { dx = target.x - player.x; dy = target.y - player.y; }
  const near = drowned.list.find((e) => Math.hypot(e.x - player.x, e.y - player.y) < 70);
  if (near) { dx = near.x - player.x; dy = near.y - player.y; trySwing(player, near.x, near.y); clubHit(drowned, player, []); }
  const len = Math.hypot(dx, dy) || 1;
  const input = { left: dx < -8, right: dx > 8, up: dy < -8, down: dy > 8 };
  if (player.wood >= 8 && !world.buildings.some((b) => b.kind === 'platform')) {
    build(player, world, clock.day, BUILD_MENU[0], []);
  }
  if (player.hunger < 40) eat(player);
  if (player.thirst < 40) drink(player, world);
  return input;
}

let last = performance.now();
let debugT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ctx.save();
  ctx.translate(s.feel.shakeX, s.feel.shakeY);
  if (s.state === 'play') {    const input = s.autopilot
      ? autopilot(dt)
      : { left: key('a') || key('arrowleft'), right: key('d') || key('arrowright'), up: key('w') || key('arrowup'), down: key('s') || key('arrowdown') };
    const events = tickPlayer(s.player, s.world, s.clock, dt, input);
    const got = tickGather(s.player, s.world, dt);
    if (got) {
      playSfx(s.audio, 'pickup');
      addFloat(s.feel, got.x, got.y - 14, `+${got.amount} ${got.kind}`, '#ffe9b0');
      burst(s.feel, got.x, got.y, '#f2c14e', 6, 60);
    }
    const cooked = tickCook(s.player, s.world, dt);
    if (cooked) { playSfx(s.audio, 'cook'); addFloat(s.feel, cooked.x, cooked.y, '+1 cooked crab', '#f2a54e'); }
    tickBarrels(s.world, s.clock, dt);
    const dev = [];
    tickDrowned(s.drowned, s.world, s.clock, s.player, dt, dev);
    for (const e of dev) {
      if (e === 'telegraph') playSfx(s.audio, 'telegraph');
      if (e === 'player-hit') { playSfx(s.audio, 'hurt'); addShake(s.feel, 9); addFlash(s.feel); addFloat(s.feel, s.player.x, s.player.y - 34, '-12', '#ff6a5a'); }
      if (e === 'kill') { playSfx(s.audio, 'kill'); addShake(s.feel, 4); }
      if (e === 'drowning') { /* quiet drain, no spam */ }
    }
    tickClock(s.clock, dt);
    if (s.clock.day !== s.lastDay) {
      s.lastDay = s.clock.day;
      if (s.clock.day > TOTAL_DAYS) { s.state = 'won'; playSfx(s.audio, 'win'); }
      else {
        spawnDayNodes(s.world, s.clock.day);
        s.drowned.spawnedTonight = 0;
        playSfx(s.audio, 'dawn');
        addFloat(s.feel, s.player.x, s.player.y - 40, `DAY ${s.clock.day} — new driftwood washed up`, '#ffe9b0');
      }
    }
    if (s.player.dead) { s.state = 'dead'; playSfx(s.audio, 'hurt'); }
    if (s.buildMsgT > 0) { s.buildMsgT -= dt; if (s.buildMsgT <= 0) s.buildMsg = ''; }
    if (s.autopilot) {
      s.testT += dt;
      if (s.testT > s.testLen && !s.testDone) {
        s.testDone = true;
        s.state = 'dead'; // stop the loop cleanly; result is in #debug
      }
    }
    tickFeel(s.feel, dt);
  }
  // World under the camera; HUD, title and end screens unscaled on top.
  const cam = camCenter(s.player);
  ctx.save();
  ctx.translate(640, 360);
  ctx.scale(ZOOM, ZOOM);
  ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, s);
  ctx.restore();
  if (s.state === 'play') drawHud(ctx, s);
  if (s.state === 'title') drawTitle(ctx);
  if (s.state === 'dead') drawEnd(ctx, false);
  if (s.state === 'won') drawEnd(ctx, true);
  ctx.restore();
  debugT += dt;
  if (debugT > 0.5) {
    debugT = 0;
    debugEl.textContent = JSON.stringify({
      state: s.state, day: s.clock.day, tide: +tideHeight(s.clock).toFixed(2),
      hp: Math.round(s.player.health), hunger: Math.round(s.player.hunger), thirst: Math.round(s.player.thirst),
      wood: s.player.wood, kills: s.player.kills, gathered: s.player.gathered,
      enemies: s.drowned.list.length, buildings: s.world.buildings.length,
      errors, testDone: s.testDone,
    });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function drawTitle(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,16,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#39f5d0';
  ctx.font = 'bold 84px monospace';
  ctx.fillText('TIDEBOUND', 640, 220);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('Survive 5 days on a sinking mangrove islet. The tide is the boss.', 640, 270);
  ctx.fillStyle = '#fff';
  ctx.font = '18px monospace';
  ctx.fillText('Low tide exposes the mudflats — gather wood, shellfish, crabs.', 640, 330);
  ctx.fillText('High tide floods them. At night the Drowned rise with the water.', 640, 360);
  ctx.fillText('Wood is scarce: ~12 driftwood a day. Platform 8 · Palisade 6 · Torch 3 · Cookfire 5 · Barrel 4 · Raft 12 (day 3+).', 640, 390);
  ctx.fillText('Raw crab fills you but can make you sick. Brackish water quenches but hurts.', 640, 420);
  ctx.fillStyle = '#39f5d0';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('CLICK TO BEGIN — WASD move · CLICK swing · B build · Q eat · F drink', 640, 500);
  ctx.restore();
}

function drawEnd(ctx, won) {
  ctx.save();
  ctx.fillStyle = won ? 'rgba(6,30,20,0.78)' : 'rgba(30,6,10,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#39f5d0' : '#ff6a5a';
  ctx.font = 'bold 56px monospace';
  ctx.fillText(won ? 'YOU SURVIVED THE TIDE' : 'THE TIDE TOOK YOU', 640, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '20px monospace';
  ctx.fillText(`Days: ${Math.min(s.clock.day, TOTAL_DAYS)} · Drowned slain: ${s.player.kills} · Gathered: ${s.player.gathered}`, 640, 360);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('CLICK TO TRY AGAIN', 640, 430);
  ctx.restore();
}
