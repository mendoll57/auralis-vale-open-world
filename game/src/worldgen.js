// worldgen.js — grows the valley from a seed: pine forest, village houses,
// crop fields, fences, lamps, signposts, campfires, pickups, slimes and
// wildlife. Placement respects roads, water and landmark clearings so the
// routes a player sees are always walkable and readable.

import { BAY, LAKE, LANDMARKS, RIVER, ROADS, WORLD_H, WORLD_W } from "./config.js";
import { world } from "./state.js";
import { chance, dist, pick, range, rngStream } from "./utils.js";

// Distance from a point to a road/river polyline segment chain.
export function distToPath(x, y, path) {
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, dist(x, y, ax + dx * t, ay + dy * t));
  }
  return best;
}

export function distToRoads(x, y) {
  return Math.min(...ROADS.map((r) => distToPath(x, y, r)));
}

export function inWater(x, y, pad = 0) {
  const lake = ((x - LAKE.x) / (LAKE.rx + pad)) ** 2 + ((y - LAKE.y) / (LAKE.ry + pad)) ** 2 < 1;
  const bay = ((x - BAY.x) / (BAY.rx + pad)) ** 2 + ((y - BAY.y) / (BAY.ry + pad)) ** 2 < 1;
  return lake || bay || distToPath(x, y, RIVER) < 46 + pad;
}

function scatter(rng, count, accept) {
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const x = range(rng, 60, WORLD_W - 60), y = range(rng, 60, WORLD_H - 60);
    if (accept(x, y)) out.push({ x, y });
  }
  return out;
}

const HOUSE_SPOTS = [
  [1615, 1435, "#b5524a"], [1830, 1430, "#4a6cb5"], [1560, 1565, "#c87a3a"],
  [1870, 1575, "#7a5aa8"], [1705, 1365, "#4a9e7a"], [1470, 1480, "#b5524a"],
  [1960, 1485, "#c8a24a"], [2660, 1845, "#4a7ab5"], [2880, 1990, "#b5524a"],
  [2760, 2060, "#4a9e7a"], [700, 700, "#6b4a35"],
];

export function generateWorld(seed) {
  const rng = rngStream(seed, "worldgen");
  const clearOfRoads = (x, y, pad) => distToRoads(x, y) > pad && !inWater(x, y, 10);

  // Village + harbor houses, each with a door, windows and a chimney.
  world.houses = HOUSE_SPOTS.map(([x, y, roof]) => ({
    x, y, w: range(rng, 104, 132), h: range(rng, 84, 104), roof,
    wall: pick(rng, ["#f3e5c8", "#e8dcc0", "#f7ecd4", "#e2d4b8"]),
    chimney: chance(rng, 0.8),
  }));

  // Crop fields south and east of the village, in striped rows.
  world.fields = [
    { x: 2050, y: 1660, w: 420, h: 260, c: "#c9a94e", row: "#b3923a" },
    { x: 1330, y: 1760, w: 360, h: 240, c: "#8fbf5a", row: "#79a84a" },
    { x: 2150, y: 1380, w: 300, h: 200, c: "#d8b45e", row: "#c09a44" },
    { x: 1200, y: 1330, w: 260, h: 180, c: "#a5c96e", row: "#8fb457" },
  ];

  // Pines crowd the forest and peak; round trees and sakura dot the meadows.
  const pineSpots = scatter(rng, 300, (x, y) =>
    (dist(x, y, 640, 830) < 560 || dist(x, y, 760, 330) < 470) && clearOfRoads(x, y, 52));
  const meadowSpots = scatter(rng, 190, (x, y) =>
    clearOfRoads(x, y, 56) && dist(x, y, 1700, 1520) > 330 && dist(x, y, 2780, 1920) > 300);
  world.trees = [
    ...pineSpots.map((p) => ({ ...p, kind: "pine", s: range(rng, 0.85, 1.5), sway: range(rng, 0, 6.28) })),
    ...meadowSpots.map((p) => ({
      ...p, s: range(rng, 0.58, 0.98), sway: range(rng, 0, 6.28),
      kind: pick(rng, ["round", "round", "round", "sakura", "autumn", "dead"]),
    })),
  ].sort((a, b) => a.y - b.y);

  world.rocks = scatter(rng, 130, (x, y) => clearOfRoads(x, y, 40))
    .map((p) => ({ ...p, s: range(rng, 0.5, 1.6), rot: range(rng, 0, 6.28) }));
  world.flowers = scatter(rng, 420, (x, y) => !inWater(x, y))
    .map((p) => ({ ...p, c: pick(rng, ["#ff8fab", "#ffd166", "#ffffff", "#c39bff", "#ff9e6b"]),
                   s: range(rng, 2.4, 4.4) }));
  world.grassTufts = scatter(rng, 650, (x, y) => !inWater(x, y))
    .map((p) => ({ ...p, s: range(rng, 0.7, 1.4), lean: range(rng, -0.4, 0.4) }));
  world.mushrooms = scatter(rng, 46, (x, y) => dist(x, y, 640, 830) < 520 && !inWater(x, y))
    .map((p) => ({ ...p, s: range(rng, 0.7, 1.3), glow: range(rng, 0, 6.28) }));

  // Fences line the village lane and the horse paddock.
  world.fences = [];
  for (let x = 1420; x <= 1980; x += 56) if (Math.abs(x - 1700) > 90) world.fences.push({ x, y: 1695 });
  for (let x = 1400; x <= 1640; x += 56) world.fences.push({ x, y: 1560 });
  for (let y = 1560; y <= 1740; y += 56) world.fences.push({ x: 1400, y });

  // Lantern posts along village and harbor roads; they light up at dusk.
  world.lamps = [];
  for (const road of [ROADS[0], ROADS[4]]) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const steps = Math.floor(dist(ax, ay, bx, by) / 330);
      for (let sIdx = 1; sIdx <= steps; sIdx++) {
        const t = sIdx / (steps + 1);
        world.lamps.push({ x: ax + (bx - ax) * t + 34, y: ay + (by - ay) * t - 20, flicker: range(rng, 0, 6.28) });
      }
    }
  }

  // Signposts double as fast-travel points once their landmark is found.
  world.signposts = LANDMARKS.map((l) => ({
    x: l.x - 150, y: l.y + 150, landmarkId: l.id, label: l.name,
  }));

  world.campfires = [
    { x: 1640, y: 1560 }, { x: 760, y: 920 }, { x: 2620, y: 1880 },
    { x: 2280, y: 980 }, { x: 900, y: 470 },
  ].map((p) => ({ ...p, phase: range(rng, 0, 6.28) }));

  // Quest pickups: moon-herbs in the forest, sun-crystals in the ruins.
  world.herbs = scatter(rng, 9, (x, y) => dist(x, y, 640, 830) < 480 && clearOfRoads(x, y, 30))
    .map((p) => ({ ...p, taken: false, glow: range(rng, 0, 6.28) }));
  world.crystals = [
    { x: 2640, y: 290 }, { x: 2800, y: 300 }, { x: 2720, y: 430 },
    { x: 2580, y: 380 }, { x: 2860, y: 420 },
  ].map((p) => ({ ...p, taken: false, glow: range(rng, 0, 6.28) }));
  world.coins = scatter(rng, 60, (x, y) => !inWater(x, y, 6))
    .map((p) => ({ ...p, taken: false, spin: range(rng, 0, 6.28) }));
  world.berries = scatter(rng, 26, (x, y) => clearOfRoads(x, y, 34))
    .map((p) => ({ ...p, taken: false }));

  // Slimes guard Ondrel and wander the meadow edges.
  world.slimes = [
    ...scatter(rng, 7, (x, y) => dist(x, y, 2720, 330) < 330 && !inWater(x, y)),
    ...scatter(rng, 5, (x, y) => dist(x, y, 1700, 1520) > 700 && clearOfRoads(x, y, 60)),
  ].map((p) => ({
    ...p, homeX: p.x, homeY: p.y, hp: 3, alive: true, respawn: 0,
    phase: range(rng, 0, 6.28), dir: range(rng, 0, 6.28), hop: 0,
  }));

  // Wildlife: village chickens, shy deer, butterflies, bird flocks.
  world.chickens = scatter(rng, 9, (x, y) => dist(x, y, 1700, 1560) < 300)
    .map((p) => ({ ...p, tx: p.x, ty: p.y, phase: range(rng, 0, 6.28), wait: range(rng, 0, 3) }));
  world.deer = scatter(rng, 6, (x, y) => dist(x, y, 1100, 900) < 700 && clearOfRoads(x, y, 50))
    .map((p) => ({ ...p, tx: p.x, ty: p.y, dir: 0, phase: range(rng, 0, 6.28), flee: 0 }));
  world.butterflies = scatter(rng, 22, (x, y) => !inWater(x, y))
    .map((p) => ({ ...p, phase: range(rng, 0, 6.28),
                   c: pick(rng, ["#ffb3d9", "#a8d8ff", "#ffe29a", "#d3b8ff"]) }));
  world.birds = Array.from({ length: 14 }, () => ({
    x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H),
    vx: range(rng, 26, 44), phase: range(rng, 0, 6.28),
  }));
  world.clouds = Array.from({ length: 16 }, () => ({
    x: range(rng, -300, WORLD_W), y: range(rng, -200, WORLD_H),
    s: range(rng, 0.7, 1.8), speed: range(rng, 7, 16),
  }));
  world.stars = Array.from({ length: 180 }, () => ({
    x: range(rng, 0, 1280), y: range(rng, 0, 720),
    s: range(rng, 0.6, 1.9), twinkle: range(rng, 0, 6.28),
  }));
  world.ripples = []; world.particles = []; world.footprints = [];
  world.smoke = []; world.leaves = [];
}
