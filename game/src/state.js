// state.js — the one mutable game state every module shares.
// Systems mutate it, renderers read it, hud.js mirrors it into the DOM.
// Keeping it in one object avoids import cycles between the modules.

import { HORSE_HOME, NPC_DEFS } from "./config.js";

export const G = {
  started: false, paused: false, won: false, photoMode: false,
  stage: 0,               // current quest stage (index into QUESTS)
  dayT: 0.16,             // 0..1 across a day; 0 = 06:00 dawn
  dayCount: 0,            // whole days lived; drives the season cycle
  weather: "Clear", weatherT: 90,
  playSeconds: 0, shakeT: 0, fadeT: 0, toastTimer: 0, bannerTimer: 0,
  dialog: null, shopOpen: false, mapOpen: false, journalOpen: false,
  fishing: null,          // { phase, needle, zoneLo, zoneHi, dir }
  discovered: new Set(["village"]),
  achievements: new Set(),
  fishCaught: 0, slimesBonked: 0, soupsCooked: 0,
  currentArea: "village",
  cam: { x: 1060, y: 1160 },
  keys: new Set(),
  clickTarget: null,
  stick: { active: false, dx: 0, dy: 0 },
  seed: 20261224,
};

export const player = {
  x: 1700, y: 1585, vx: 0, vy: 0, dir: -Math.PI / 2, moving: false,
  hp: 100, energy: 100, coins: 8, herbs: 0, crystals: 0, xp: 0,
  berries: 1, fish: 0, soup: 0, swing: 0, hurt: 0, walkPhase: 0,
  riding: false, hasLantern: false, hasBoots: false, stepT: 0,
};

// Bramble the horse: follows when called by proximity, rideable with E.
export const horse = {
  x: HORSE_HOME.x, y: HORSE_HOME.y, dir: 0.4, grazePhase: 0, walkPhase: 0,
};

// The cat that adopts you once you have fed it a fish (or just met it).
export const cat = { x: 1740, y: 1560, dir: 0, adopted: false, phase: 0 };

export const npcs = NPC_DEFS.map((def) => ({
  def, name: def.name, x: def.home[0], y: def.home[1],
  tx: def.home[0], ty: def.home[1], dir: Math.PI / 2, walkPhase: 0,
  moving: false, lineIndex: 0,
}));

// Filled by worldgen.js: scenery, pickups, creatures and props.
export const world = {
  trees: [], rocks: [], flowers: [], grassTufts: [], fields: [],
  houses: [], fences: [], lamps: [], signposts: [], campfires: [],
  patches: [], bushes: [], banners: [], hayBales: [], crates: [],
  flowerBeds: [], hedges: [],
  herbs: [], crystals: [], coins: [], berries: [], mushrooms: [],
  slimes: [], chickens: [], deer: [], butterflies: [], birds: [],
  clouds: [], stars: [], ripples: [], particles: [], footprints: [],
  smoke: [], leaves: [],
};

export function hourOfDay() { return (G.dayT * 24 + 6) % 24; }

// One season per in-game day: tint, drifting petals/pollen/leaves/snow
// and the clock label all follow it, so returning tomorrow feels new.
export const SEASONS = [
  { name: "Spring", icon: "🌸" }, { name: "Summer", icon: "🌻" },
  { name: "Autumn", icon: "🍂" }, { name: "Winter", icon: "❄️" },
];
export function season() { return SEASONS[G.dayCount % SEASONS.length]; }

// 0 at deep night, 1 at midday: drives sky tint, shadows and lanterns.
export function daylight() {
  const h = hourOfDay();
  if (h < 5 || h > 20.5) return 0;
  if (h < 8) return (h - 5) / 3;
  if (h > 17.5) return Math.max(0, (20.5 - h) / 3);
  return 1;
}

export function resetRun() {
  G.stage = 0; G.won = false; G.playSeconds = 0; G.fishing = null;
  G.dayCount = 0; G.paused = false;
  G.dialog = null; G.shopOpen = false; G.mapOpen = false;
  G.discovered = new Set(["village"]);
  G.achievements = new Set();
  G.fishCaught = 0; G.slimesBonked = 0; G.soupsCooked = 0;
  Object.assign(player, {
    x: 1700, y: 1585, vx: 0, vy: 0, hp: 100, energy: 100, coins: 8,
    herbs: 0, crystals: 0, xp: 0, berries: 1, fish: 0, soup: 0,
    riding: false, hasLantern: false, hasBoots: false,
  });
  horse.x = HORSE_HOME.x; horse.y = HORSE_HOME.y;
  cat.adopted = false; cat.x = 1740; cat.y = 1560;
  for (const item of [...world.herbs, ...world.crystals, ...world.coins, ...world.berries]) {
    item.taken = false;
  }
  for (const s of world.slimes) { s.alive = true; s.hp = 3; }
}
