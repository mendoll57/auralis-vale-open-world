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
    player.x = 1890; player.y = 1585; player.dir = -2.62;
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
  // Dusk harbor: lighthouse whole in frame with its beam sweeping, dock,
  // boat and lantern light, Wren and Bramble large in the foreground.
  night() {
    discoverAll();
    G.stage = 2;
    player.x = 2705; player.y = 1875; player.dir = 0.2;
    player.coins = 27; player.xp = 80; player.hasLantern = true;
    horse.x = 2598; horse.y = 1812; horse.dir = 0.2;
    cat.adopted = true; cat.x = 2772; cat.y = 1932;
    G.dayT = 0.595; G.weather = "Clear";
    updateQuestPanel();
    showToast("⚓ Gullsong Harbor", "The lighthouse sweeps the bay — fish from the dock");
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
  // Freeze the toast/banner timers so the staged moment holds still
  // for the capture; the game underneath stays fully playable.
  G.toastTimer = 999;
  return true;
}
