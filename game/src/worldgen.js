// worldgen.js — grows the valley from a seed: pine forest, village houses,
// crop fields, fences, lamps, signposts, campfires, pickups, slimes and
// wildlife. Placement respects roads, water and landmark clearings so the
// routes a player sees are always walkable and readable.

import { BAY, CLOCK_TOWER, ELDER_TREE, LAKE, LANDMARKS, RIVER, ROADS, WINDMILL, WORLD_H, WORLD_W } from "./config.js";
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
  // Tall structures keep a clearing so their silhouettes stay readable.
  const clearOfLandmarks = (x, y) =>
    dist(x, y, WINDMILL.x, WINDMILL.y) > 215 &&
    dist(x, y, CLOCK_TOWER.x, CLOCK_TOWER.y) > 165 &&
    dist(x, y, ELDER_TREE.x, ELDER_TREE.y) > 240 &&
    dist(x, y, 2720, 392) > 300 && dist(x, y, 1785, 1445) > 150 &&
    dist(x, y, 3010, 1830) > 270;
  const pineSpots = scatter(rng, 360, (x, y) =>
    (dist(x, y, 640, 830) < 560 || dist(x, y, 760, 330) < 470) &&
    clearOfRoads(x, y, 52) && clearOfLandmarks(x, y));
  const meadowSpots = scatter(rng, 270, (x, y) =>
    clearOfRoads(x, y, 56) && dist(x, y, 1700, 1520) > 450 &&
    dist(x, y, 2780, 1920) > 320 && clearOfLandmarks(x, y));
  world.trees = [
    ...pineSpots.map((p) => ({ ...p, kind: "pine", s: range(rng, 0.85, 1.5), sway: range(rng, 0, 6.28) })),
    ...meadowSpots.map((p) => ({
      ...p, s: range(rng, 0.62, 1.0), sway: range(rng, 0, 6.28),
      kind: pick(rng, ["round", "round", "round", "sakura", "autumn", "dead"]),
    })),
  ].sort((a, b) => a.y - b.y);

  world.rocks = scatter(rng, 170, (x, y) => clearOfRoads(x, y, 40))
    .map((p) => ({ ...p, s: range(rng, 0.55, 1.9), rot: range(rng, 0, 6.28) }));
  // Wildflowers grow in drifts, not confetti: cluster centres, then
  // blooms scattered tightly around each so meadows read in patches.
  world.flowers = [];
  for (const c of scatter(rng, 150, (x, y) => !inWater(x, y, 6))) {
    const col = pick(rng, ["#ff8fab", "#ffd166", "#ffffff", "#c39bff", "#ff9e6b"]);
    const n = 5 + Math.floor(rng() * 7);
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.29, r = rng() * 46;
      world.flowers.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.62,
        c: rng() < 0.75 ? col : "#ffffff", s: range(rng, 2.8, 5.2) });
    }
  }
  world.grassTufts = scatter(rng, 1150, (x, y) => !inWater(x, y))
    .map((p) => ({ ...p, s: range(rng, 0.75, 1.55), lean: range(rng, -0.4, 0.4) }));
  // Soft tonal patches break the flat meadow into readable terrain:
  // sun-bleached grass, deep moss, worn earth near the roads.
  world.patches = scatter(rng, 130, (x, y) => !inWater(x, y, 30))
    .map((p) => ({ ...p, rx: range(rng, 70, 210), ry: range(rng, 34, 96),
      c: pick(rng, ["rgba(255,240,170,.13)", "rgba(46,110,52,.16)",
                    "rgba(160,120,70,.12)", "rgba(120,190,90,.15)"]) }));
  // Bushes and hedges give every road and field edge a middle layer.
  world.bushes = scatter(rng, 170, (x, y) =>
    clearOfRoads(x, y, 44) && dist(x, y, 1700, 1520) > 340 && clearOfLandmarks(x, y))
    .map((p) => ({ ...p, s: range(rng, 0.7, 1.5),
      c: pick(rng, ["#3f7a3a", "#4d9448", "#35784a", "#5da353"]) }));
  world.hedges = [];
  for (const f of world.fields) {
    for (let x = f.x - f.w / 2 + 24; x < f.x + f.w / 2 - 10; x += 44) {
      if (rng() < 0.82) world.hedges.push({ x, y: f.y - f.h / 2 - 8, s: range(rng, 0.8, 1.25) });
      if (rng() < 0.82) world.hedges.push({ x, y: f.y + f.h / 2 + 8, s: range(rng, 0.8, 1.25) });
    }
  }
  // Hay bales in the crop fields, crates and barrels where people work.
  world.hayBales = [];
  for (const f of world.fields)
    for (let i = 0; i < 5; i++)
      world.hayBales.push({ x: f.x + range(rng, -f.w / 2 + 40, f.w / 2 - 40),
        y: f.y + range(rng, -f.h / 2 + 34, f.h / 2 - 34), s: range(rng, 0.85, 1.2) });
  world.crates = [
    [1888, 1508], [1922, 1544], [1548, 1612], [1512, 1578], [1992, 1448],
    [2562, 1852], [2598, 1886], [2846, 1952], [2620, 2020], [1742, 1628],
  ].map(([x, y], i) => ({ x, y, barrel: i % 3 === 2, rot: range(rng, -0.16, 0.16) }));
  // Flower beds tucked against the village and harbor houses.
  world.flowerBeds = world.houses.flatMap((h) => [
    { x: h.x - h.w / 2 - 26, y: h.y + h.h / 2 - 6, s: range(rng, 0.9, 1.3) },
    { x: h.x + h.w / 2 + 26, y: h.y + h.h / 2 - 6, s: range(rng, 0.9, 1.3) },
  ]);
  // Festival banners line the village lane and the harbor road; their
  // flags wave in the breeze and mark the route from far off.
  world.banners = [];
  for (const road of [ROADS[0], ROADS[4], ROADS[5]]) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const steps = Math.floor(dist(ax, ay, bx, by) / 260);
      for (let k = 1; k <= steps; k++) {
        const t = k / (steps + 1), side = k % 2 ? 1 : -1;
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        world.banners.push({
          x: ax + dx * t + (-dy / len) * 46 * side,
          y: ay + dy * t + (dx / len) * 46 * side,
          c: pick(rng, ["#d95f4e", "#f5b84a", "#4a9ec8", "#7a5aa8", "#3f8f7a"]),
          phase: range(rng, 0, 6.28),
        });
      }
    }
  }
  world.mushrooms = scatter(rng, 46, (x, y) => dist(x, y, 640, 830) < 520 && !inWater(x, y))
    .map((p) => ({ ...p, s: range(rng, 0.7, 1.3), glow: range(rng, 0, 6.28) }));

  // Fences line the village lane and the horse paddock.
  world.fences = [];
  for (let x = 1420; x <= 1980; x += 56) if (Math.abs(x - 1700) > 90) world.fences.push({ x, y: 1695 });
  for (let x = 1400; x <= 1640; x += 56) world.fences.push({ x, y: 1560 });
  for (let y = 1560; y <= 1740; y += 56) world.fences.push({ x: 1400, y });

  // Lantern posts along village and harbor roads; they light up at dusk.
  world.lamps = [];
  for (const road of [ROADS[0], ROADS[2], ROADS[4], ROADS[5]]) {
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
