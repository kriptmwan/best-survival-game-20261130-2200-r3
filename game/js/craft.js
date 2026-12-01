// craft.js — building and cooking. Wood is the single bottleneck: every plank
// spent on one build is visibly not spent on another. Raft unlocks on day 3 only,
// so the early game is a forced platform-vs-palisade choice, not four-way paralysis.
import { COSTS, nearBuilding, onPlatform } from './world.js';
import { clamp, dist } from './util.js';

export const BUILD_MENU = [
  { key: '1', kind: 'platform', label: 'Stilt platform', cost: COSTS.platform, desc: 'dry ground at high tide' },
  { key: '2', kind: 'palisade', label: 'Palisade', cost: COSTS.palisade, desc: 'blocks the Drowned' },
  { key: '3', kind: 'torch', label: 'Torch', cost: COSTS.torch, desc: 'light slows the Drowned' },
  { key: '4', kind: 'cookfire', label: 'Cookfire', cost: COSTS.cookfire, desc: 'cook crabs — safe food' },
  { key: '5', kind: 'barrel', label: 'Rain barrel', cost: COSTS.barrel, desc: 'catches rain — clean water' },
  { key: '6', kind: 'raft', label: 'Raft', cost: COSTS.raft, desc: 'reach the 2nd islet (day 3+)' },
];

export function canBuild(player, day, item) {
  if (item.kind === 'raft' && day < 3) return { ok: false, why: 'raft needs day 3' };
  if (item.kind === 'raft' && player.raftBuilt) return { ok: false, why: 'raft already built' };
  if (player.wood < item.cost) return { ok: false, why: `needs ${item.cost} wood` };
  return { ok: true };
}

// Place a building at the player's feet (platform/palisade/torch/cookfire/barrel)
// or build the raft at the shore. Returns the building or null.
export function build(player, world, day, item, events) {
  const check = canBuild(player, day, item);
  if (!check.ok) return { built: null, why: check.why };
  player.wood -= item.cost;
  let b;
  if (item.kind === 'raft') {
    b = { kind: 'raft', x: 760, y: 560, hp: 99, water: 0 };
    world.raftBuilt = true; player.raftBuilt = true;
  } else {
    const gx = clamp(player.x + player.facing * 44, 40, 1240);
    const gy = clamp(player.y + 30, 40, 680);
    b = { kind: item.kind, x: gx, y: gy, hp: item.kind === 'palisade' ? 4 : 99, water: 0 };
  }
  world.buildings.push(b);
  events.push('build');
  return { built: b, why: null };
}

// Cook at a cookfire: 1 raw crab -> 1 cooked crab. Takes 1.5s at the fire.
export function tickCook(player, world, dt) {
  const fire = nearBuilding(world, player.x, player.y, 'cookfire', 80);
  if (!fire || player.crab <= 0) return null;
  player.cookT = (player.cookT ?? 0) + dt;
  if (player.cookT >= 1.5) {
    player.cookT = 0; player.crab--; player.cooked++;
    return { kind: 'cooked', amount: 1, x: fire.x, y: fire.y - 20 };
  }
  return null;
}

// Rain fills barrels: 1 water per 2s of rain.
export function tickBarrels(world, clock, dt) {
  if (clock.rain <= 0) return;
  for (const b of world.buildings) {
    if (b.kind === 'barrel' && b.water < 5) b.water = Math.min(5, b.water + dt / 2);
  }
}
