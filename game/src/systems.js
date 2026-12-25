// systems.js — how the vale lives: movement with weight (acceleration,
// sprint stamina, horse gallop), villager schedules, wildlife, slime
// combat, pickups, the six-stage quest chain, dialogue, fishing timing
// game, campfire cooking, the market shop, achievements, landmark
// discovery, weather and the day cycle.

import { sfx } from "./audio.js";
import { FISHING_DOCK, LANDMARKS, MARKET_STALL, QUESTS, SHRINE, WORLD_H, WORLD_W } from "./config.js";
import { hideDialog, renderShop, showBanner, showDialog, showToast, updateQuestPanel } from "./hud.js";
import { G, cat, horse, hourOfDay, npcs, player, world } from "./state.js";
import { angleTo, clamp, dist } from "./utils.js";
import { distToRoads, inWater } from "./worldgen.js";

export function burst(x, y, color, n = 12, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.29, v = speed * (0.35 + Math.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
      age: 0, life: 0.55 + Math.random() * 0.5, size: 2.6 + Math.random() * 3.4, color,
    });
  }
}

export function achievement(id, label, hint) {
  if (G.achievements.has(id)) return;
  G.achievements.add(id);
  showToast(`🏆 Achievement: ${label}`, hint);
  sfx.quest();
}

function gainCoins(n, x, y) {
  player.coins += n;
  if (x !== undefined) burst(x, y - 16, "#ffd166", 9, 105);
  if (player.coins >= 25) achievement("rich", "Coin Collector", "Held 25 coins");
}

function completeStage(nextStage, toastMain, toastSub) {
  G.stage = nextStage;
  updateQuestPanel();
  showToast(toastMain, toastSub);
  sfx.quest();
  burst(player.x, player.y - 30, "#ffd166", 22, 170);
}

// --- Dialogue ------------------------------------------------------------
export function talkTo(npc) {
  const line = npc.def.lines[Math.min(G.stage, npc.def.lines.length - 1)] ||
    npc.def.lines[npc.lineIndex++ % npc.def.lines.length];
  G.dialog = { npc, stageAtTalk: G.stage };
  showDialog(npc.name, line);
  player.dir = angleTo(player.x, player.y, npc.x, npc.y);
}

export function advanceDialog() {
  if (!G.dialog) return;
  const { npc } = G.dialog;
  G.dialog = null;
  hideDialog();
  if (npc.name === "Elder Mira" && G.stage === 0) {
    player.xp += 20; gainCoins(10);
    completeStage(1, "◆ Quest complete: The Vale Awakens", "🪙 +10 coins · ⭐ +20 XP — gather 3 moon-herbs");
  } else if (npc.name === "Elder Mira" && G.stage === 5) {
    player.xp += 100; gainCoins(40);
    G.stage = 6; updateQuestPanel();
    winGame();
  } else if (npc.name === "Tomas the Baker") {
    openShop();
  }
}

export function openShop() {
  G.shopOpen = true;
  document.getElementById("shop").style.display = "flex";
  renderShop(buyItem);
}
export function closeShop() {
  G.shopOpen = false;
  document.getElementById("shop").style.display = "none";
}

export function buyItem(item) {
  if (player.coins < item.price) { showToast("🪙 Not enough coins", "Bonk slimes, fish, or finish quests"); return; }
  player.coins -= item.price;
  if (item.id === "berry") player.berries++;
  if (item.id === "bread") player.hp = clamp(player.hp + 40, 0, 100);
  if (item.id === "soup") player.soup++;
  if (item.id === "lantern") player.hasLantern = true;
  if (item.id === "boots") player.hasBoots = true;
  sfx.buy();
  showToast(`🧺 Bought ${item.label}`, item.blurb);
  renderShop(buyItem);
}

export function eatSoup() {
  if (player.soup <= 0) { showToast("🍲 No soup carried", "Cook berry + moon-herb at a campfire, or buy some"); return; }
  player.soup--;
  player.hp = 100; player.energy = 100;
  showToast("🍲 Warm soup", "HP and energy fully restored");
  sfx.cook();
  burst(player.x, player.y - 24, "#ffb199", 12, 90);
}

// --- Fishing timing game ---------------------------------------------------
function startFishing() {
  G.fishing = { phase: "wait", waitT: 0.9 + Math.random() * 1.6, needle: 0, dir: 1,
                zoneLo: 0.58 + Math.random() * 0.2, zoneHi: 0 };
  G.fishing.zoneHi = G.fishing.zoneLo + 0.17;
  player.dir = angleTo(player.x, player.y, FISHING_DOCK.x, FISHING_DOCK.y + 60);
  document.getElementById("fishBar").style.display = "block";
  document.getElementById("fishZone").style.left = (G.fishing.zoneLo * 100) + "%";
  document.getElementById("fishZone").style.width = ((G.fishing.zoneHi - G.fishing.zoneLo) * 100) + "%";
  sfx.cast();
  showToast("🎣 Cast!", "Wait for the bite, then strike in the green");
}

function resolveFishing() {
  const f = G.fishing;
  if (!f) return;
  if (f.phase === "wait") {
    showToast("🎣 Too soon…", "The fish was only thinking about it");
    endFishing();
    return;
  }
  const hit = f.needle >= f.zoneLo && f.needle <= f.zoneHi;
  endFishing();
  if (hit) {
    player.fish++; G.fishCaught++;
    const coins = 4 + Math.floor(Math.random() * 5);
    gainCoins(coins, player.x, player.y);
    player.xp += 8;
    sfx.catchFish();
    burst(player.x, player.y - 30, "#9be7ff", 16, 150);
    achievement("angler", "Harbor Angler", "Caught your first fish");
    if (G.stage === 2) {
      player.xp += 30; gainCoins(12);
      completeStage(3, "◆ Quest complete: The Fisher's Blessing",
        "🪙 +12 coins · ⭐ +30 XP — recover sun-crystals at Ondrel");
    } else {
      showToast("🐟 Caught a silverfin!", `Sold for 🪙 ${coins} · ⭐ +8 XP`);
    }
    if (!cat.adopted && dist(player.x, player.y, cat.x, cat.y) < 420) adoptCat();
  } else {
    showToast("🎣 It slipped away…", "Strike while the needle is in the green");
    sfx.splash();
  }
}

function endFishing() {
  G.fishing = null;
  document.getElementById("fishBar").style.display = "none";
}

function adoptCat() {
  cat.adopted = true;
  showToast("🧡 The cat has adopted you", "It will follow you around the vale now");
  sfx.meow();
  burst(cat.x, cat.y - 18, "#ffb3d9", 14, 100);
}

// --- Cooking ----------------------------------------------------------------
function cookSoup() {
  if (player.berries < 1 || player.herbs < 1) {
    showToast("🔥 Campfire cooking", `Needs 🫐 1 berry + 🌿 1 moon-herb (you have 🫐 ${player.berries} · 🌿 ${player.herbs})`);
    return;
  }
  player.berries--; player.herbs--; player.soup++;
  G.soupsCooked++;
  sfx.cook();
  burst(player.x, player.y - 26, "#ffb199", 16, 110);
  achievement("chef", "Campfire Chef", "Cooked a berry-herb soup");
  showToast("🍲 Berry-herb soup cooked", "Press Q to eat it on the road");
  updateQuestPanel();
}

// --- Interaction dispatch (E key / INTERACT button) -------------------------
export function nearestOf(list, maxDist, filter = () => true) {
  let best = null, bestD = maxDist;
  for (const item of list) {
    if (!filter(item)) continue;
    const d = dist(player.x, player.y, item.x, item.y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

export function nearestNpc(maxDist) { return nearestOf(npcs, maxDist); }

export function interact() {
  if (G.dialog) { advanceDialog(); return; }
  if (G.fishing) { resolveFishing(); return; }
  if (player.riding) {
    player.riding = false;
    horse.x = player.x + 44; horse.y = player.y + 16;
    showToast("🐴 Dismounted", "Bramble will graze nearby — E to ride again");
    return;
  }
  if (dist(player.x, player.y, horse.x, horse.y) < 105) {
    player.riding = true;
    sfx.neigh();
    achievement("rider", "Vale Rider", "Rode Bramble the horse");
    showToast("🐴 Riding Bramble", "Shift to gallop · E to dismount");
    return;
  }
  if (G.stage === 4 && dist(player.x, player.y, SHRINE.x, SHRINE.y) < 150) {
    relightShrine();
    return;
  }
  const sign = nearestOf(world.signposts, 100);
  if (sign) {
    document.getElementById("mapOverlay").style.display = "flex";
    G.mapOpen = true;
    showToast(`🪧 ${sign.label}`, "Click a discovered landmark to fast-travel");
    return;
  }
  if (nearestOf(world.campfires, 105)) { cookSoup(); return; }
  if (dist(player.x, player.y, FISHING_DOCK.x, FISHING_DOCK.y) < 130) { startFishing(); return; }
  if (dist(player.x, player.y, MARKET_STALL.x, MARKET_STALL.y) < 130) { openShop(); return; }
  const npc = nearestNpc(110);
  if (npc) { talkTo(npc); return; }
  if (!cat.adopted && dist(player.x, player.y, cat.x, cat.y) < 80) adoptCat();
}

export function interactPrompt() {
  if (!G.started || G.dialog || G.won) return "";
  const act = matchMedia("(pointer: coarse)").matches ? "INTERACT" : "E";
  if (G.fishing) return G.fishing.phase === "bite"
    ? `<b>${act}</b> Strike — in the green!` : "🎣 Waiting for a bite…";
  if (player.riding) return `<b>${act}</b> Dismount`;
  if (dist(player.x, player.y, horse.x, horse.y) < 105) return `<b>${act}</b> Ride Bramble 🐴`;
  if (G.stage === 4 && dist(player.x, player.y, SHRINE.x, SHRINE.y) < 150)
    return `<b>${act}</b> Place the sun-crystals ☀️`;
  if (nearestOf(world.signposts, 100)) return `<b>${act}</b> Map &amp; fast-travel`;
  if (nearestOf(world.campfires, 105))
    return `<b>${act}</b> Cook soup (🫐${player.berries} + 🌿${player.herbs})`;
  if (dist(player.x, player.y, FISHING_DOCK.x, FISHING_DOCK.y) < 130)
    return `<b>${act}</b> Fish from the dock 🎣`;
  if (dist(player.x, player.y, MARKET_STALL.x, MARKET_STALL.y) < 130)
    return `<b>${act}</b> Browse Tomas' stall 🧺`;
  const npc = nearestNpc(110);
  if (npc) return `<b>${act}</b> Talk to ${npc.name}`;
  return "";
}

function relightShrine() {
  player.crystals = Math.max(0, player.crystals - 3);
  player.xp += 60;
  sfx.fanfare();
  G.shakeT = 0.35;
  burst(SHRINE.x, SHRINE.y - 50, "#ffd166", 46, 240);
  burst(SHRINE.x, SHRINE.y - 50, "#fff3c4", 30, 170);
  achievement("dawn", "Dawnbearer", "Relit the Dawn Shrine");
  completeStage(5, "☀️ The Dawn Shrine blazes again!",
    "⭐ +60 XP — return to Elder Mira in Sunpetal Village");
  G.dayT = 0.06; // sunrise answers the shrine
  G.weather = "Clear";
}

export function winGame() {
  G.won = true;
  sfx.fanfare();
  const mins = Math.floor(G.playSeconds / 60);
  const secs = Math.floor(G.playSeconds % 60);
  document.getElementById("finalStats").textContent =
    `⏱ ${mins}:${String(secs).padStart(2, "0")} · 🪙 ${player.coins} coins · ` +
    `⭐ ${player.xp} XP · 🐟 ${G.fishCaught} fish · 🏆 ${G.achievements.size} achievements · ` +
    `🗺 ${G.discovered.size}/${LANDMARKS.length} landmarks`;
  document.getElementById("ending").style.display = "flex";
  burst(player.x, player.y - 40, "#ffd166", 40, 220);
}

export function fastTravel(landmark) {
  if (!G.discovered.has(landmark.id)) {
    showToast("🗺 Not discovered yet", "Walk there first — the road is half the game");
    return;
  }
  G.fadeT = 1;
  sfx.travel();
  player.x = landmark.x + 60;
  player.y = landmark.y + 120;
  if (player.riding) { horse.x = player.x; horse.y = player.y; }
  G.mapOpen = false;
  document.getElementById("mapOverlay").style.display = "none";
  showToast(`🗺 Fast-travelled to ${landmark.name}`, landmark.blurb);
}

// --- Combat -------------------------------------------------------------------
export function swing() {
  if (player.swing > 0 || player.riding) return;
  player.swing = 0.32;
  sfx.swing();
  for (const slime of world.slimes) {
    if (!slime.alive) continue;
    if (dist(player.x, player.y, slime.x, slime.y) < 92) {
      slime.hp--;
      slime.x += Math.cos(player.dir) * 34;
      slime.y += Math.sin(player.dir) * 34;
      burst(slime.x, slime.y - 16, "#8be89a", 10, 120);
      sfx.bonk();
      if (slime.hp <= 0) {
        slime.alive = false; slime.respawn = 45;
        G.slimesBonked++;
        gainCoins(3, slime.x, slime.y);
        player.xp += 8;
        showToast("💚 Slime bonked!", "🪙 +3 coins · ⭐ +8 XP");
        if (G.slimesBonked >= 5) achievement("slime", "Slime Bonker", "Bonked 5 slimes");
      }
    }
  }
}

// --- Per-frame update -----------------------------------------------------------
function updatePlayer(dt) {
  let ix = 0, iy = 0;
  if (G.keys.has("a") || G.keys.has("arrowleft")) ix -= 1;
  if (G.keys.has("d") || G.keys.has("arrowright")) ix += 1;
  if (G.keys.has("w") || G.keys.has("arrowup")) iy -= 1;
  if (G.keys.has("s") || G.keys.has("arrowdown")) iy += 1;
  if (G.stick.active) { ix = G.stick.dx; iy = G.stick.dy; }
  if ((ix || iy)) G.clickTarget = null;
  else if (G.clickTarget) {
    const d = dist(player.x, player.y, G.clickTarget.x, G.clickTarget.y);
    if (d < 14) G.clickTarget = null;
    else { ix = (G.clickTarget.x - player.x) / d; iy = (G.clickTarget.y - player.y) / d; }
  }
  const mag = Math.hypot(ix, iy);
  const sprinting = (G.keys.has("shift")) && player.energy > 1 && mag > 0;
  const bootBoost = player.hasBoots ? 1.18 : 1;
  const baseSpeed = player.riding ? (sprinting ? 520 : 330) : (sprinting ? 330 : 215);
  const speed = baseSpeed * bootBoost;
  const accel = player.riding ? 5.2 : 9;      // horse has more weight
  const tx = mag ? (ix / Math.max(1, mag)) * speed * Math.min(1, mag) : 0;
  const ty = mag ? (iy / Math.max(1, mag)) * speed * Math.min(1, mag) : 0;
  player.vx += (tx - player.vx) * Math.min(1, accel * dt);
  player.vy += (ty - player.vy) * Math.min(1, accel * dt);
  const nx = clamp(player.x + player.vx * dt, 40, WORLD_W - 40);
  const ny = clamp(player.y + player.vy * dt, 40, WORLD_H - 40);
  // Water and house walls block; slide along them axis by axis.
  const blocked = (x, y) => inWater(x, y, -14) ||
    world.houses.some((h) => Math.abs(x - h.x) < h.w / 2 + 12 && Math.abs(y - h.y) < h.h / 2 + 8);
  if (!blocked(nx, player.y)) player.x = nx; else player.vx = 0;
  if (!blocked(player.x, ny)) player.y = ny; else player.vy = 0;

  player.moving = Math.hypot(player.vx, player.vy) > 24;
  if (player.moving) {
    player.dir = Math.atan2(player.vy, player.vx);
    player.walkPhase += dt * (player.riding ? 11 : sprinting ? 13 : 9.5);
    if (player.riding) {
      horse.x = player.x; horse.y = player.y; horse.dir = player.dir;
      horse.walkPhase = player.walkPhase;
    }
    player.stepT -= dt * Math.hypot(player.vx, player.vy) / 90;
    if (player.stepT <= 0) {
      player.stepT = 1;
      const onRoad = distToRoads(player.x, player.y) < 30;
      if (player.riding) sfx.hoof();
      else sfx.step(onRoad ? "stone" : "grass");
      world.footprints.push({ x: player.x, y: player.y + 14, rot: player.dir, age: 0 });
      if (world.footprints.length > 90) world.footprints.shift();
      if (dist(player.x, player.y, 2520, 760) < 430 || dist(player.x, player.y, 2780, 1920) < 460) {
        world.ripples.push({ x: player.x, y: player.y + 16, age: 0, life: 1.6 });
      }
    }
  }
  if (sprinting && player.moving) player.energy = clamp(player.energy - dt * 17, 0, 100);
  else player.energy = clamp(player.energy + dt * 11, 0, 100);
  player.hp = clamp(player.hp + dt * 0.55, 0, 100);
  if (player.swing > 0) player.swing -= dt;
  if (player.hurt > 0) player.hurt -= dt;
}

function npcTarget(npc) {
  const h = hourOfDay();
  if (G.weather === "Rain") return npc.def.home;   // shelter from rain
  let best = npc.def.spots[0];
  for (const spot of npc.def.spots) if (h >= spot[0]) best = spot;
  return [best[1], best[2]];
}

function updateNpcs(dt) {
  for (const npc of npcs) {
    if (G.dialog && G.dialog.npc === npc) { npc.moving = false; continue; }
    const [tx, ty] = npcTarget(npc);
    const d = dist(npc.x, npc.y, tx, ty);
    if (d > 12) {
      const speed = 74;
      npc.dir = angleTo(npc.x, npc.y, tx, ty);
      npc.x += Math.cos(npc.dir) * speed * dt;
      npc.y += Math.sin(npc.dir) * speed * dt;
      npc.walkPhase += dt * 8;
      npc.moving = true;
    } else npc.moving = false;
  }
}

function updateAnimals(dt, t) {
  if (!player.riding) {
    const d = dist(horse.x, horse.y, player.x, player.y);
    if (d > 620) { // Bramble ambles after you across the vale
      horse.dir = angleTo(horse.x, horse.y, player.x, player.y);
      horse.x += Math.cos(horse.dir) * 150 * dt;
      horse.y += Math.sin(horse.dir) * 150 * dt;
      horse.walkPhase += dt * 8;
    }
  }
  const catTarget = cat.adopted ? player : null;
  if (catTarget) {
    const d = dist(cat.x, cat.y, player.x - 40, player.y + 26);
    if (d > 54) {
      cat.dir = angleTo(cat.x, cat.y, player.x - 40, player.y + 26);
      const speed = clamp(d * 1.6, 90, 360);
      cat.x += Math.cos(cat.dir) * speed * dt;
      cat.y += Math.sin(cat.dir) * speed * dt;
      cat.phase += dt * 13;
    }
  }
  for (const chicken of world.chickens) {
    chicken.wait -= dt;
    if (chicken.wait <= 0) {
      chicken.tx = chicken.x + (Math.random() - 0.5) * 190;
      chicken.ty = chicken.y + (Math.random() - 0.5) * 150;
      chicken.wait = 1.6 + Math.random() * 3;
    }
    const d = dist(chicken.x, chicken.y, chicken.tx, chicken.ty);
    if (d > 6) {
      chicken.x += (chicken.tx - chicken.x) / d * 44 * dt;
      chicken.y += (chicken.ty - chicken.y) / d * 44 * dt;
    }
  }
  for (const deer of world.deer) {
    const d = dist(deer.x, deer.y, player.x, player.y);
    if (d < 230) deer.flee = 1.6;
    if (deer.flee > 0) {
      deer.flee -= dt;
      deer.dir = angleTo(player.x, player.y, deer.x, deer.y);
      deer.x = clamp(deer.x + Math.cos(deer.dir) * 265 * dt, 50, WORLD_W - 50);
      deer.y = clamp(deer.y + Math.sin(deer.dir) * 265 * dt, 50, WORLD_H - 50);
    }
  }
  for (const bird of world.birds) {
    bird.x += bird.vx * dt;
    bird.y += Math.sin(t * 0.7 + bird.phase) * 14 * dt;
    if (bird.x > WORLD_W + 60) { bird.x = -60; bird.y = Math.random() * WORLD_H; }
  }
}

function updateSlimes(dt) {
  for (const slime of world.slimes) {
    if (!slime.alive) {
      slime.respawn -= dt;
      if (slime.respawn <= 0) { slime.alive = true; slime.hp = 3; slime.x = slime.homeX; slime.y = slime.homeY; }
      continue;
    }
    const d = dist(slime.x, slime.y, player.x, player.y);
    if (d < 300 && !player.riding) {
      slime.dir = angleTo(slime.x, slime.y, player.x, player.y);
      slime.x += Math.cos(slime.dir) * 62 * dt;
      slime.y += Math.sin(slime.dir) * 62 * dt;
    }
    if (d < 46 && player.hurt <= 0 && !player.riding) {
      player.hp = clamp(player.hp - 9, 1, 100);
      player.hurt = 0.9;
      G.shakeT = Math.max(G.shakeT, 0.22);
      sfx.hurt();
      burst(player.x, player.y - 20, "#ff9e8a", 9, 110);
      showToast("💚 A slime bumped you!", "Space / click to swing back");
    }
  }
}

function updatePickups() {
  for (const herb of world.herbs) {
    if (!herb.taken && dist(player.x, player.y, herb.x, herb.y) < 44) {
      herb.taken = true; player.herbs++;
      sfx.pickup(); burst(herb.x, herb.y - 14, "#a8e6ff", 12, 110);
      showToast("🌿 Moon-herb gathered", `${Math.min(3, player.herbs)}/3 for Elder Mira`);
      if (G.stage === 1 && player.herbs >= 3) {
        gainCoins(15); player.xp += 25;
        completeStage(2, "◆ Quest complete: Moon-Herbs for Mira",
          "🪙 +15 coins · 🍲 soup recipe learned — fish at Gullsong Harbor");
      }
      updateQuestPanel();
    }
  }
  for (const crystal of world.crystals) {
    if (!crystal.taken && dist(player.x, player.y, crystal.x, crystal.y) < 48) {
      crystal.taken = true; player.crystals++;
      sfx.pickup(); burst(crystal.x, crystal.y - 16, "#ffd166", 16, 140);
      showToast("💎 Sun-crystal recovered", `${Math.min(3, player.crystals)}/3 from Ondrel`);
      if (G.stage === 3 && player.crystals >= 3) {
        gainCoins(25); player.xp += 50;
        completeStage(4, "◆ Quest complete: Crystals of Ondrel",
          "🪙 +25 coins · ⭐ +50 XP — carry them to Dawnspire Peak");
      }
      updateQuestPanel();
    }
  }
  for (const coin of world.coins) {
    if (!coin.taken && dist(player.x, player.y, coin.x, coin.y) < 40) {
      coin.taken = true; gainCoins(1, coin.x, coin.y); sfx.coin();
    }
  }
  for (const berry of world.berries) {
    if (!berry.taken && dist(player.x, player.y, berry.x, berry.y) < 46) {
      berry.taken = true; player.berries++;
      sfx.pickup(); burst(berry.x, berry.y - 14, "#c39bff", 9, 95);
      showToast("🫐 Berry picked", "Cook it with a moon-herb at a campfire");
    }
  }
}

function updateDiscovery() {
  let nearest = null, nearestD = Infinity;
  for (const landmark of LANDMARKS) {
    const d = dist(player.x, player.y, landmark.x, landmark.y);
    if (d < nearestD) { nearestD = d; nearest = landmark; }
    if (d < landmark.r && !G.discovered.has(landmark.id)) {
      G.discovered.add(landmark.id);
      showBanner(landmark.name);
      showToast(`✦ Discovered ${landmark.name}`, landmark.blurb);
      sfx.discover();
      player.xp += 15;
      if (G.discovered.size === LANDMARKS.length)
        achievement("explorer", "Vale Explorer", "Discovered all 6 landmarks");
      if (landmark.id !== "village")
        achievement("first-steps", "First Steps", "Left Sunpetal Village");
    }
  }
  G.currentArea = nearest ? nearest.id : G.currentArea;
}

function updateFishing(dt) {
  const f = G.fishing;
  if (!f) return;
  if (f.phase === "wait") {
    f.waitT -= dt;
    if (f.waitT <= 0) {
      f.phase = "bite"; f.needle = 0; f.dir = 1;
      showToast("🎣 A bite!", "Strike in the green!");
      sfx.splash();
      world.ripples.push({ x: player.x + Math.cos(player.dir) * 92,
                           y: player.y + Math.sin(player.dir) * 70, age: 0, life: 1.8 });
    }
  } else {
    f.needle += f.dir * dt * 1.15;
    if (f.needle > 1) { f.needle = 1; f.dir = -1; }
    if (f.needle < 0) { f.needle = 0; f.dir = 1; }
    document.getElementById("fishNeedle").style.left = (f.needle * 100) + "%";
  }
}

function updateAmbient(dt, t) {
  // Chimney smoke, falling leaves, particles, footprints, ripples.
  if (Math.random() < dt * 7) {
    const house = world.houses[Math.floor(Math.random() * world.houses.length)];
    if (house && house.chimney)
      world.smoke.push({ x: house.x + house.w / 4 + 8, y: house.y - house.h / 2 - 50, age: 0, life: 3.2 });
  }
  if (Math.random() < dt * 5) {
    const tree = world.trees[Math.floor(Math.random() * world.trees.length)];
    if (tree) world.leaves.push({
      x: tree.x + (Math.random() - 0.5) * 60, y: tree.y - 60,
      rot: Math.random() * 6.29, age: 0,
      color: tree.kind === "sakura" ? "#f2aec6" : tree.kind === "autumn" ? "#e8934a" : "#74bd63",
    });
  }
  for (const list of [world.particles, world.ripples, world.smoke]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.age += dt;
      if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
      if (list === world.smoke) { p.x += 14 * dt; p.y -= 26 * dt; }
      if (p.age > p.life) list.splice(i, 1);
    }
  }
  for (let i = world.footprints.length - 1; i >= 0; i--) {
    world.footprints[i].age += dt;
    if (world.footprints[i].age > 6) world.footprints.splice(i, 1);
  }
  for (let i = world.leaves.length - 1; i >= 0; i--) {
    const leaf = world.leaves[i];
    leaf.age += dt; leaf.y += 34 * dt;
    leaf.x += Math.sin(t * 2.4 + leaf.rot) * 26 * dt;
    leaf.rot += dt * 2.2;
    if (leaf.age > 3.4) world.leaves.splice(i, 1);
  }
}

export function update(dt, t) {
  G.playSeconds += dt;
  const prevDayT = G.dayT;
  G.dayT = (G.dayT + dt / 420) % 1;          // a full day in 7 minutes
  if (G.dayT < prevDayT) {                   // dawn: a new day, a new season
    G.dayCount++;
    const names = ["Spring 🌸", "Summer 🌻", "Autumn 🍂", "Winter ❄️"];
    showToast(`🌅 Day ${G.dayCount + 1} in the vale`,
      `${names[G.dayCount % 4]} has come to Auralis Vale`);
  }
  G.weatherT -= dt;
  if (G.weatherT <= 0) {
    G.weatherT = 75 + Math.random() * 90;
    G.weather = Math.random() < 0.24 ? "Rain" : Math.random() < 0.4 ? "Breezy" : "Clear";
    if (G.weather === "Rain") showToast("🌧 Rain over the vale", "Villagers head home; the lake rings with ripples");
  }
  if (G.weather === "Rain" && Math.random() < dt * 3) {
    world.ripples.push({
      x: player.x + (Math.random() - 0.5) * 900,
      y: player.y + (Math.random() - 0.5) * 560, age: 0, life: 1.3,
    });
  }
  updatePlayer(dt);
  updateNpcs(dt);
  updateAnimals(dt, t);
  updateSlimes(dt);
  updatePickups();
  updateDiscovery();
  updateFishing(dt);
  updateAmbient(dt, t);
  if (G.toastTimer > 0) {
    G.toastTimer -= dt;
    if (G.toastTimer <= 0) document.getElementById("toast").classList.remove("show");
  }
  if (G.bannerTimer > 0) {
    G.bannerTimer -= dt;
    if (G.bannerTimer <= 0) document.getElementById("banner").classList.remove("show");
  }
  if (G.shakeT > 0) G.shakeT -= dt;
  if (G.fadeT > 0) G.fadeT = Math.max(0, G.fadeT - dt * 1.6);
  void QUESTS;
}
