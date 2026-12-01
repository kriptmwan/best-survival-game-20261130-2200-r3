// player.js — the castaway: movement, club combat, gathering, eating, drinking.
// Every action costs something: gathering takes time, eating raw crab risks health,
// drinking brackish water trades health for thirst. That is the survival pressure.
import { clamp, dist } from './util.js';
import { waterDepth, onPlatform, nearBuilding, COSTS } from './world.js';
import { isNight, tideHeight } from './tide.js';

export function makePlayer() {
  return {
    x: 430, y: 300, r: 16, vx: 0, vy: 0, facing: 1, // facing: -1 left, 1 right
    health: 100, hunger: 82, thirst: 78,
    wood: 0, crab: 0, shell: 0, cooked: 0, water: 0,
    swing: 0, swingCd: 0, hurt: 0, gatherT: 0, gatherTarget: null,
    eating: 0, drinking: 0, speed: 165, dead: false, won: false,
    steps: 0, kills: 0, gathered: 0,
  };
}

const KEYS = {};
export function bindKeys() {
  addEventListener('keydown', (e) => {
    KEYS[e.key.toLowerCase()] = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
  });
  addEventListener('keyup', (e) => { KEYS[e.key.toLowerCase()] = false; });
}
export function key(k) { return !!KEYS[k]; }

// Swing the driftwood club. Returns true when a swing starts.
export function trySwing(p, mx, my) {
  if (p.swingCd > 0 || p.swing > 0) return false;
  p.swing = 0.22; p.swingCd = 0.38;
  p.facing = mx >= p.x ? 1 : -1;
  return true;
}

// Move + drain. dt seconds. Returns events for feel/audio.
export function tickPlayer(p, world, clock, dt, input) {
  const events = [];
  if (p.dead || p.won) return events;
  let ax = 0, ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  const len = Math.hypot(ax, ay) || 1;
  ax /= len; ay /= len;
  const depth = waterDepth(p.x, p.y, tideHeight(clock));
  const inWater = depth > 0.05 && !onPlatform(world, p.x, p.y);
  const speed = p.speed * (inWater ? (depth > 0.35 ? 0.45 : 0.7) : 1);
  p.vx = ax * speed; p.vy = ay * speed;
  p.x = clamp(p.x + p.vx * dt, 20, 1260);
  p.y = clamp(p.y + p.vy * dt, 20, 700);
  if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
  if (ax !== 0 || ay !== 0) p.steps += dt * 6;

  // Drains: hunger + thirst fall; faster at night, faster in deep water.
  const night = isNight(clock) ? 1.5 : 1;
  p.hunger = clamp(p.hunger - dt * 1.15 * night, 0, 100);
  p.thirst = clamp(p.thirst - dt * 1.45 * night, 0, 100);
  if (p.hunger <= 0) { p.health -= dt * 2.2; events.push('starving'); }
  if (p.thirst <= 0) { p.health -= dt * 2.8; events.push('parched'); }
  if (inWater && depth > 0.35) { p.health -= dt * 2.0; events.push('drowning'); }
  // Regen only when fed AND watered — survival is earned, not free.
  if (p.hunger > 50 && p.thirst > 50 && p.health > 0 && p.health < 100) p.health = clamp(p.health + dt * 1.2, 0, 100);
  if (p.health <= 0) { p.health = 0; p.dead = true; events.push('died'); }

  p.swingCd = Math.max(0, p.swingCd - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  p.eating = Math.max(0, p.eating - dt);
  p.drinking = Math.max(0, p.drinking - dt);
  return events;
}

// Gather the nearest node within reach. Takes 0.9s of standing still.
export function tickGather(p, world, dt) {
  if (p.gatherT > 0) {
    p.gatherT -= dt;
    const t = p.gatherTarget;
    if (p.gatherT <= 0 && t && t.alive) {
      t.alive = false;
      if (t.kind === 'wood') { p.wood += t.amount; }
      if (t.kind === 'shell') { p.shell += t.amount; }
      if (t.kind === 'crab') { p.crab += t.amount; }
      p.gathered += t.amount;
      return { kind: t.kind, amount: t.amount, x: t.x, y: t.y };
    }
    return null;
  }
  let best = null, bd = 46;
  for (const n of world.nodes) {
    if (!n.alive) continue;
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < bd) { bd = d; best = n; }
  }
  if (best) { p.gatherT = 0.9; p.gatherTarget = best; }
  return null;
}

// Eat: cooked crab is safe; raw crab fills hunger but risks -6 HP. Shellfish: +12 hunger.
export function eat(p) {
  if (p.eating > 0) return null;
  if (p.cooked > 0) { p.cooked--; p.hunger = clamp(p.hunger + 34, 0, 100); p.eating = 0.5; return { what: 'cooked crab', hp: 0, hunger: 34 }; }
  if (p.crab > 0) {
    p.crab--; p.hunger = clamp(p.hunger + 26, 0, 100); p.eating = 0.5;
    const sick = Math.random() < 0.35;
    if (sick) p.health = clamp(p.health - 6, 0, 100);
    return { what: 'raw crab', hp: sick ? -6 : 0, hunger: 26 };
  }
  if (p.shell > 0) { p.shell--; p.hunger = clamp(p.hunger + 12, 0, 100); p.eating = 0.5; return { what: 'shellfish', hp: 0, hunger: 12 }; }
  return null;
}

// Drink: barrel water is clean; lagoon water is brackish (thirst up, health down).
export function drink(p, world) {
  if (p.drinking > 0) return null;
  const barrel = nearBuilding(world, p.x, p.y, 'barrel', 70);
  if (barrel && barrel.water > 0) {
    barrel.water--; p.thirst = clamp(p.thirst + 42, 0, 100); p.drinking = 0.5;
    return { what: 'rainwater', hp: 0, thirst: 42 };
  }
  p.thirst = clamp(p.thirst + 34, 0, 100);
  p.health = clamp(p.health - 6, 0, 100);
  p.drinking = 0.5;
  return { what: 'brackish water', hp: -6, thirst: 34 };
}
export { COSTS };
