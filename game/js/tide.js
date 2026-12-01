// tide.js — the clock that runs TIDEBOUND: day/night cycle + tide cycle.
// Day 60s, night 40s (100s per day). Tide period 80s: low tide exposes the
// mudflats for gathering; high tide floods them and, at night, brings the Drowned.
import { clamp } from './util.js';

export const DAY_LEN = 60;      // seconds of daylight per day
export const NIGHT_LEN = 40;    // seconds of night per day
export const DAY_TOTAL = DAY_LEN + NIGHT_LEN;
export const TIDE_PERIOD = 80;  // seconds per full tide cycle
export const TOTAL_DAYS = 5;    // survive to dawn of day 6 to win

export function makeClock() {
  return { t: 0, day: 1, rain: 0, rainTimer: 25 + Math.random() * 20 };
}

// Seconds into the current day (0..DAY_TOTAL).
export function dayTime(clock) { return clock.t % DAY_TOTAL; }
export function isNight(clock) { return dayTime(clock) >= DAY_LEN; }
// 0 = dawn, 1 = dusk, 1..2 = night progress.
export function daylight(clock) {
  const dt = dayTime(clock);
  if (dt < DAY_LEN) return 1 - dt / DAY_LEN;      // 1 at dawn -> 0 at dusk
  return (dt - DAY_LEN) / NIGHT_LEN;              // 0 at dusk -> 1 at dawn
}
// Tide height 0 (low) .. 1 (high). Sine wave; low tide at t=0.
export function tideHeight(clock) {
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * clock.t) / TIDE_PERIOD);
}
export function isHighTide(clock) { return tideHeight(clock) > 0.62; }
export function isLowTide(clock) { return tideHeight(clock) < 0.38; }

// Advance the clock; rain comes in short showers (fills barrels).
export function tickClock(clock, dt) {
  clock.t += dt;
  clock.day = Math.min(TOTAL_DAYS + 1, 1 + Math.floor(clock.t / DAY_TOTAL));
  clock.rainTimer -= dt;
  if (clock.rainTimer <= 0) {
    clock.rain = clock.rain > 0 ? 0 : 6 + Math.random() * 8; // shower length
    clock.rainTimer = clock.rain > 0 ? clock.rain : 20 + Math.random() * 30;
  }
  if (clock.rain > 0) clock.rain -= dt;
  return clock;
}
export function tideLabel(clock) {
  const h = tideHeight(clock);
  if (h > 0.85) return 'HIGH TIDE';
  if (h < 0.15) return 'LOW TIDE';
  return tideHeight(clock) > 0.5 ? 'TIDE RISING' : 'TIDE FALLING';
}
export function clockLabel(clock) {
  const dt = dayTime(clock);
  const hh = isNight(clock) ? Math.floor(((dt - DAY_LEN) / NIGHT_LEN) * 8) + 20
    : Math.floor((dt / DAY_LEN) * 12) + 6;
  return `DAY ${Math.min(clock.day, TOTAL_DAYS)} — ${String(hh % 24).padStart(2, '0')}:00`;
}
export { clamp };
