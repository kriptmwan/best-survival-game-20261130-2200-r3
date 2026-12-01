// drowned.js — the threat. The Drowned rise out of the lagoon at NIGHT and shamble
// toward the player, thickest at high tide. Each one telegraphs: it rears back and
// flashes red for 0.6s before it lunges, so the hit is always readable — and dodgeable.
import { clamp, dist } from './util.js';
import { tideHeight, isNight } from './tide.js';
import { waterDepth, torchLight, palisadeBlocks, ISLET_X, ISLET_Y, ISLET_R } from './world.js';

export function makeDrowned() { return { list: [], spawnedTonight: 0, spawnTimer: 0 }; }

// How many rise tonight: night 1 = 2, then +2 a night, capped at 9.
export function tonightCount(day) { return Math.min(2 + (day - 1) * 2, 9); }

export function spawnDrowned(d, world, clock, x, y) {
  d.list.push({ x, y, r: 15, hp: 3, state: 'rise', t: 0, windup: 0, vx: 0, vy: 0, lunge: 0, flash: 0, seed: Math.random() * 10 });
  d.spawnedTonight++;
}

export function tickDrowned(d, world, clock, player, dt, events) {
  const night = isNight(clock);
  const tide = tideHeight(clock);
  // Spawn through the night, staggered: one every ~7s, every ~4s at high tide
  // (the water brings more of them). Night 1 must have Drowned — the tide cycle
  // and the day cycle drift, so spawning is driven by night, not by tide height.
  if (night) {
    d.spawnTimer -= dt;
    if (d.spawnTimer <= 0 && d.spawnedTonight < tonightCount(clock.day)) {
      d.spawnTimer = tide > 0.62 ? 4 : 7;
      const a = Math.random() * Math.PI * 2;
      const r = ISLET_R * (0.95 + Math.random() * 0.25);
      spawnDrowned(d, world, clock, ISLET_X + Math.cos(a) * r, ISLET_Y + Math.sin(a) * r * 0.82);
    }
  } else {
    d.spawnTimer = 0;
  }
  for (const e of d.list) {
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    if (e.state === 'rise') { if (e.t > 0.8) { e.state = 'hunt'; e.t = 0; } continue; }
    const dd = dist(e.x, e.y, player.x, player.y);
    const lit = torchLight(world, e.x, e.y);
    // Torches slow them: they hate the light.
    const speed = (lit ? 34 : 62) + clock.day * 3;
    if (e.state === 'hunt') {
      const a = Math.atan2(player.y - e.y, player.x - e.x);
      e.vx = Math.cos(a) * speed; e.vy = Math.sin(a) * speed;
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (dd < 52 && !palisadeBlocks(world, e.x, e.y)) { e.state = 'windup'; e.windup = 0.6; e.t = 0; events.push('telegraph'); }
    } else if (e.state === 'windup') {
      e.windup -= dt;
      e.x -= Math.cos(Math.atan2(player.y - e.y, player.x - e.x)) * 14 * dt; // rear back
      if (e.windup <= 0) { e.state = 'lunge'; e.lunge = 0.28; }
    } else if (e.state === 'lunge') {
      const a = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += Math.cos(a) * 260 * dt; e.y += Math.sin(a) * 260 * dt;
      e.lunge -= dt;
      if (dd < 34 && player.hurt <= 0) {
        player.health = clamp(player.health - 12, 0, 100);
        player.hurt = 0.7;
        // Knockback: the player is thrown away from the hit.
        player.x = clamp(player.x + Math.cos(a) * 34, 20, 1260);
        player.y = clamp(player.y + Math.sin(a) * 34, 20, 700);
        events.push('player-hit');
        if (player.health <= 0) { player.health = 0; player.dead = true; events.push('died'); }
      }
      if (e.lunge <= 0) { e.state = 'recover'; e.t = 0; }
    } else if (e.state === 'recover') {
      if (e.t > 0.9) { e.state = 'hunt'; e.t = 0; }
    }
    // At dawn they sink back into the lagoon.
    if (!night && e.state !== 'rise') { e.state = 'sink'; e.t = 0; }
    if (e.state === 'sink' && e.t > 1.2) e.hp = 0;
  }
  // Remove the dead/sunk.
  d.list = d.list.filter((e) => e.hp > 0);
}

// The club connects: arc in front of the player, knockback + flash on the Drowned.
export function clubHit(d, player, events) {
  let hits = 0;
  const reach = 58, arc = 1.1;
  for (const e of d.list) {
    const dd = dist(player.x, player.y, e.x, e.y);
    if (dd > reach + e.r) continue;
    const a = Math.atan2(e.y - player.y, e.x - player.x);
    const facing = player.facing >= 0 ? 0 : Math.PI;
    let da = Math.abs(a - facing);
    if (da > Math.PI) da = 2 * Math.PI - da;
    if (da > arc) continue;
    e.hp -= 1; e.flash = 0.18; hits++;
    const ka = Math.atan2(e.y - player.y, e.x - player.x);
    e.x += Math.cos(ka) * 26; e.y += Math.sin(ka) * 26; // knockback
    if (e.hp <= 0) { player.kills++; events.push('kill'); }
  }
  if (hits > 0) events.push('hit');
  return hits;
}
