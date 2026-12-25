// shots.js — screenshot staging for the entry's own screenshots.
// ?shot=cover|map|night|ruins|shop&seed=1 puts Wren in a real, playable
// moment (same code, same world) so the maker can capture honest renders
// that show the horizon, map, character, route, landmarks, task and
// reward at a glance. Each scene is a distinct system: riding the route
// through Sunpetal, the full map, the dusk harbor, and crystal combat
// in the Ruins of Ondrel.

import { LANDMARKS } from "./config.js";
import { drawBigMap, showToast, updateQuestPanel } from "./hud.js";
import { toggleMap } from "./input.js";
import { G, cat, horse, player, world } from "./state.js";
import { openShop } from "./systems.js";

function discoverAll() {
  for (const landmark of LANDMARKS) G.discovered.add(landmark.id);
}

const SCENES = {
  // Cover: Wren large on Bramble in the foreground, riding the harbor
  // road into Sunpetal — clock tower and market centre-frame, windmill
  // over the east fields, crop rows and banner poles, the golden route
  // running ahead through the village toward Whisperpine, landmark
  // silhouettes on the horizon, quest reward and minimap in the HUD.
  cover() {
    discoverAll();
    G.stage = 1;
    G.dayCount = 0; // Spring petals
    G.achievements = new Set(["first-steps", "rider", "rich"]);
    player.x = 1895; player.y = 1428; player.dir = -2.88;
    player.riding = true; player.moving = true; player.walkPhase = 1.2;
    player.coins = 34; player.herbs = 1; player.xp = 45; player.berries = 2;
    horse.x = player.x; horse.y = player.y; horse.dir = player.dir;
    horse.walkPhase = 1.2;
    cat.adopted = true; cat.x = 2026; cat.y = 1512;
    G.dayT = 0.1; G.weather = "Breezy";
    updateQuestPanel();
    showToast("🐴 Riding Bramble · ✦ 6/6 landmarks discovered",
      "Moon-herbs glow in Whisperpine — follow the golden route");
  },
  // Full map: every landmark labelled, peaks, pine clusters, clock
  // tower and windmill icons, roads, river, route to the objective.
  map() {
    discoverAll();
    G.stage = 3;
    G.dayCount = 1; // Summer
    G.achievements = new Set(["first-steps", "rider", "angler", "rich"]);
    player.x = 2140; player.y = 1140; player.dir = -0.7;
    player.coins = 52; player.crystals = 1; player.xp = 120;
    horse.x = 2080; horse.y = 1200;
    G.dayT = 0.3; G.weather = "Clear";
    updateQuestPanel();
    toggleMap(true);
    drawBigMap();
  },
  // Dusk harbor: lighthouse whole in frame with its beam sweeping,
  // crane, boats, breakwater and lantern light, Wren and Bramble
  // large in the foreground, summer pollen in the golden air.
  night() {
    discoverAll();
    G.stage = 2;
    G.dayCount = 1; // Summer
    G.achievements = new Set(["first-steps", "rider", "rich"]);
    player.x = 2725; player.y = 1935; player.dir = 0.35;
    player.coins = 27; player.xp = 80; player.hasLantern = true;
    horse.x = 2622; horse.y = 1858; horse.dir = 0.3;
    cat.adopted = true; cat.x = 2792; cat.y = 2002;
    G.dayT = 0.545; G.weather = "Clear";
    updateQuestPanel();
    showToast("⚓ Gullsong Harbor · ✦ 6/6 discovered",
      "The lighthouse sweeps the bay — fish from the dock");
  },
  // Ruins combat: Wren mid-swing under the great arch of Ondrel,
  // slimes closing in with health bars, towering sun-crystal clusters,
  // obelisks, autumn leaves, quest reward for the crystals in the HUD.
  ruins() {
    discoverAll();
    G.stage = 3;
    G.dayCount = 2; // Autumn
    G.achievements = new Set(["first-steps", "rider", "angler", "chef", "rich"]);
    G.slimesBonked = 4;
    player.x = 2618; player.y = 318; player.dir = 0.32;
    player.swing = 0.2; player.hp = 82;
    player.coins = 41; player.crystals = 1; player.xp = 145; player.herbs = 1;
    horse.x = 2512; horse.y = 438; horse.dir = 0.3;
    cat.adopted = true; cat.x = 2574; cat.y = 392;
    // Stage the guard slimes around the arch approach.
    const spots = [[2712, 352], [2788, 428], [2686, 468], [2846, 330]];
    world.slimes.forEach((slime, i) => {
      if (i < spots.length) {
        slime.x = spots[i][0]; slime.y = spots[i][1];
        slime.homeX = slime.x; slime.homeY = slime.y;
        slime.alive = true; slime.hp = i === 0 ? 2 : 3;
      }
    });
    G.dayT = 0.22; G.weather = "Breezy";
    updateQuestPanel();
    showToast("💎 Crystals of Ondrel · 🏆 5 achievements",
      "Bonk the slime guard — 1/3 sun-crystals recovered");
  },
  // Market systems: slim shop counter on the left, Wren and Bramble in
  // the village street on the right with the quest panel above.
  shop() {
    discoverAll();
    G.stage = 1;
    player.x = 1905; player.y = 1565; player.dir = -0.9;
    player.coins = 46; player.herbs = 2; player.berries = 3; player.xp = 60;
    horse.x = 1995; horse.y = 1618; horse.dir = -0.9;
    cat.adopted = true; cat.x = 1848; cat.y = 1632;
    G.dayT = 0.2; G.weather = "Clear";
    updateQuestPanel();
    openShop();
  },
};

export function applyShotStaging(startGame) {
  const params = new URLSearchParams(location.search);
  const shot = params.get("shot");
  if (!shot || !SCENES[shot]) return false;
  const seed = Number(params.get("seed"));
  if (Number.isFinite(seed) && seed > 0) G.seed = seed;
  startGame();
  SCENES[shot]();
  // Hold the staged moment still for the capture: pause the simulation
  // (the camera still settles, sails/banners/crystals still animate,
  // and P resumes play). Without this, headless capture fast-forwards
  // the day cycle and the toast/season drift before the shutter fires.
  G.paused = true;
  G.toastTimer = 999;
  return true;
}
