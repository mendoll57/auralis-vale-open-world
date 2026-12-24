// utils.js — small math and seeded-random helpers shared by every module.
// The whole valley is generated from one seed, so a screenshot staging
// (?shot=cover&seed=1) and a player's first visit see the same world.

export const TAU = Math.PI * 2;

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

// Shortest signed turn from angle a to angle b, in [-PI, PI].
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

// mulberry32: tiny deterministic PRNG, good enough for trees and weather.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A named stream so worldgen, wildlife and weather never steal each
// other's numbers when one of them changes size.
export function rngStream(seed, salt) {
  let h = seed >>> 0;
  for (const ch of salt) h = (Math.imul(h, 33) ^ ch.charCodeAt(0)) >>> 0;
  return makeRng(h);
}

export function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }
export function range(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function chance(rng, p) { return rng() < p; }

// Ease a 0..1 progress value for banners, beams and pop-in effects.
export function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
export function easeInOut(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

// Format a play time as m:ss for the ending card and journal.
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ":" + String(s).padStart(2, "0");
}
