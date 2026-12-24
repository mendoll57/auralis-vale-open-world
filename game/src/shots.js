// shots.js — screenshot staging for the entry's own screenshots.
// ?shot=cover|map|night|shop&seed=1 puts Wren in a real, playable moment
// (same code, same world) so the maker can capture honest renders that
// show the map, character, route, landmarks, task and reward at a glance.

import { LANDMARKS } from "./config.js";
import { drawBigMap, showToast, updateQuestPanel } from "./hud.js";
import { toggleMap } from "./input.js";
import { G, cat, horse, player } from "./state.js";
import { openShop } from "./systems.js";

function discoverAll() {
  for (const landmark of LANDMARKS) G.discovered.add(landmark.id);
}

const SCENES = {
  // Cover: Wren on the village road by the market, horse beside her,
  // quest panel with reward, minimap with roads/labels/route, houses,
  // villagers, fields and the road running out of the village.
  cover() {
    discoverAll();
    G.stage = 1;
    // Riding Bramble up the harbor road toward Sunpetal Village, with the
    // golden route running ahead through the village toward the forest.
    player.x = 1935; player.y = 1600; player.dir = -2.62;
    player.riding = true; player.moving = true; player.walkPhase = 1.2;
    player.coins = 34; player.herbs = 1; player.xp = 45; player.berries = 2;
    horse.x = player.x; horse.y = player.y; horse.dir = player.dir;
    horse.walkPhase = 1.2;
    cat.adopted = true; cat.x = 2022; cat.y = 1672;
    G.dayT = 0.13; G.weather = "Clear";
    updateQuestPanel();
    showToast("🐴 Riding Bramble", "Moon-herbs glow in Whisperpine — follow the golden route");
  },
  // Full map: every landmark labelled, roads, river, route to objective.
  map() {
    discoverAll();
    G.stage = 3;
    player.x = 2240; player.y = 1060; player.dir = -0.7;
    player.coins = 52; player.crystals = 1; player.xp = 120;
    horse.x = 2180; horse.y = 1120;
    G.dayT = 0.3; G.weather = "Clear";
    updateQuestPanel();
    toggleMap(true);
    drawBigMap();
  },
  // Night harbor: lighthouse beam sweeping, dock, boat, lantern light.
  night() {
    discoverAll();
    G.stage = 2;
    player.x = 2480; player.y = 1740; player.dir = 0.55;
    player.coins = 27; player.xp = 80; player.hasLantern = true;
    horse.x = 2396; horse.y = 1696; horse.dir = 0.5;
    cat.adopted = true; cat.x = 2540; cat.y = 1806;
    G.dayT = 0.72; G.weather = "Clear";
    updateQuestPanel();
    showToast("⚓ Gullsong Harbor", "The lighthouse sweeps the bay — fish from the dock");
  },
  // Market systems: shop list with prices over the village stall.
  shop() {
    discoverAll();
    G.stage = 1;
    player.x = 1746; player.y = 1512; player.dir = -0.5;
    player.coins = 46; player.herbs = 2; player.berries = 3; player.xp = 60;
    horse.x = 1620; horse.y = 1580;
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
  // Freeze the toast/banner timers so the staged moment holds still
  // for the capture; the game underneath stays fully playable.
  G.toastTimer = 999;
  return true;
}
