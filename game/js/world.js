// world.js — the mangrove islet: terrain, water depth, resource nodes, buildings.
// The island is a disc of sand/mud ringed by lagoon. Ground height decides what
// floods: mudflats (low) drown at high tide; the mangrove ridge (high) stays dry;
// stilt platforms are the only dry ground on the flats at high tide.
import { mulberry32, clamp } from './util.js';
import { tideHeight } from './tide.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const ISLET_X = 430;
export const ISLET_Y = 360;
export const ISLET_R = 235;
export const ISLET2_X = 1010;
export const ISLET2_Y = 190;
export const ISLET2_R = 110;

// Costs (wood). Published wood budget: ~12-14 driftwood spawn per day on the flats.
export const COSTS = { platform: 8, palisade: 6, torch: 3, cookfire: 5, barrel: 4, raft: 12 };

export function makeWorld(seed) {
  const rng = mulberry32(seed);
  const trees = [];
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2;
    const r = 40 + rng() * (ISLET_R - 55);
    trees.push({ x: ISLET_X + Math.cos(a) * r, y: ISLET_Y + Math.sin(a) * r * 0.82, s: 0.8 + rng() * 0.5 });
  }
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const r = 15 + rng() * (ISLET2_R - 25);
    trees.push({ x: ISLET2_X + Math.cos(a) * r, y: ISLET2_Y + Math.sin(a) * r * 0.8, s: 0.7 + rng() * 0.4 });
  }
  const world = {
    seed, trees,
    nodes: [],          // {kind:'wood'|'shell'|'crab', x, y, amount, respawn}
    buildings: [],      // {kind:'platform'|'palisade'|'torch'|'cookfire'|'barrel'|'raft', x, y, hp, water}
    debris: [],         // high-water mark: stranded shells / seaweed line
    raftBuilt: false,
  };
  // High-water mark ring: stranded debris where the tide reaches on the flats.
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const r = ISLET_R * (0.86 + rng() * 0.08);
    world.debris.push({ x: ISLET_X + Math.cos(a) * r, y: ISLET_Y + Math.sin(a) * r * 0.82, k: Math.floor(rng() * 3) });
  }
  spawnDayNodes(world, 1, rng);
  return world;
}

// Fresh nodes each dawn: ~12 driftwood, 8 shellfish, 5 crabs on the flats.
export function spawnDayNodes(world, day, rng) {
  const r = rng ?? mulberry32(world.seed * 31 + day * 7);
  const spawn = (kind, n, ring) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const rr = ISLET_R * ring[0] + r() * ISLET_R * (ring[1] - ring[0]);
      world.nodes.push({ kind, x: ISLET_X + Math.cos(a) * rr, y: ISLET_Y + Math.sin(a) * rr * 0.82, amount: kind === 'crab' ? 1 : 1 + Math.floor(r() * 2), alive: true });
    }
  };
  spawn('wood', 12, [0.55, 0.98]);
  spawn('shell', 8, [0.5, 0.95]);
  spawn('crab', 5, [0.6, 1.0]);
  // Second islet is richer once the raft exists.
  if (world.raftBuilt) {
    for (let i = 0; i < 6; i++) {
      const a = r() * Math.PI * 2, rr = 20 + r() * (ISLET2_R - 30);
      world.nodes.push({ kind: 'wood', x: ISLET2_X + Math.cos(a) * rr, y: ISLET2_Y + Math.sin(a) * rr * 0.8, amount: 2, alive: true });
    }
  }
}

// Height of the ground at (x,y): 1 = ridge (never floods), 0.55 = flats (flood at high tide), 0 = lagoon.
export function groundHeight(x, y) {
  const d1 = Math.hypot(x - ISLET_X, (y - ISLET_Y) / 0.82) / ISLET_R;
  const d2 = Math.hypot(x - ISLET2_X, (y - ISLET2_Y) / 0.8) / ISLET2_R;
  if (d1 < 0.42) return 1.0;                 // mangrove ridge
  if (d1 < 1.0) return 0.55 + 0.45 * (1 - d1); // flats slope down to water
  if (d2 < 0.45) return 1.0;
  if (d2 < 1.0) return 0.6;
  return 0;
}

// Water depth at (x,y) given tide height h (0..1). >0.35 = deep (slow + draining).
export function waterDepth(x, y, h) {
  const g = groundHeight(x, y);
  if (g >= 1) return 0;
  const level = 0.35 + h * 0.75; // tide waterline
  return clamp(level - g, 0, 1);
}
export function onPlatform(world, x, y) {
  return world.buildings.some((b) => b.kind === 'platform' && Math.hypot(x - b.x, y - b.y) < 46);
}
export function nearBuilding(world, x, y, kind, r = 60) {
  return world.buildings.find((b) => b.kind === kind && Math.hypot(x - b.x, y - b.y) < r);
}
export function torchLight(world, x, y) {
  return world.buildings.some((b) => b.kind === 'torch' && Math.hypot(x - b.x, y - b.y) < 150);
}
export function palisadeBlocks(world, x, y) {
  return world.buildings.some((b) => b.kind === 'palisade' && Math.hypot(x - b.x, y - b.y) < 26);
}
