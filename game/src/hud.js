// hud.js — everything the player reads around the world: vitals, quest
// panel with its reward, compass, the minimap (roads, landmark labels and
// the golden route to the objective), the full map with fast-travel,
// journal, shop list, toasts, discovery banners and dialogue.

import { BAY, CLOCK_TOWER, ELDER_TREE, LAKE, LANDMARKS, QUESTS, RIVER, ROADS, SHOP_ITEMS, WINDMILL, WORLD_H, WORLD_W } from "./config.js";
import { G, daylight, hourOfDay, player, season, world } from "./state.js";
import { angleTo, clamp, dist } from "./utils.js";

export const $ = (id) => document.getElementById(id);
const mm = $("minimap"), mmx = mm.getContext("2d");

export function questTarget() {
  return G.stage < QUESTS.length ? QUESTS[G.stage].target : null;
}

export function showToast(main, sub = "") {
  const el = $("toast");
  el.innerHTML = "";
  el.append(document.createTextNode(main));
  if (sub) { const s = document.createElement("small"); s.textContent = sub; el.append(s); }
  el.classList.add("show");
  G.toastTimer = 3.8;
}

export function showBanner(placeName) {
  $("bannerPlace").textContent = placeName;
  $("banner").classList.add("show");
  G.bannerTimer = 3.4;
}

export function updateQuestPanel() {
  if (G.stage >= QUESTS.length) {
    $("questTitle").textContent = "The Vale Glows Again";
    $("questText").textContent = "Free-roam the valley: fish, cook, ride, explore.";
    $("questReward").textContent = "🏆 Vale Legend — every road is yours";
    return;
  }
  const q = QUESTS[G.stage];
  $("questTitle").textContent = q.title;
  let text = q.text;
  if (G.stage === 1) text = text.replace(/🌿 \d\/3/, `🌿 ${Math.min(3, player.herbs)}/3`);
  if (G.stage === 3) text = text.replace(/💎 \d\/3/, `💎 ${Math.min(3, player.crystals)}/3`);
  $("questText").textContent = text;
  $("questReward").textContent = q.reward;
}

function dayLabel() {
  const h = hourOfDay();
  if (h < 5) return "🌙 Deep night";
  if (h < 8) return "🌅 Sunrise";
  if (h < 12) return "☀️ Morning";
  if (h < 15) return "🌞 Midday";
  if (h < 18) return "🌤️ Afternoon";
  if (h < 20.5) return "🌇 Sunset";
  return "🌙 Night";
}

// Compass strip: landmark initials and the objective diamond slide by
// bearing relative to the way Wren faces (or last moved).
function drawCompass() {
  const strip = $("compassStrip");
  const marks = [];
  const add = (x, y, label, cls) => {
    let rel = angleTo(player.x, player.y, x, y) - player.dir;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) < 1.25) marks.push({ left: 50 + (rel / 1.25) * 48, label, cls });
  };
  for (const l of LANDMARKS) if (G.discovered.has(l.id)) add(l.x, l.y, l.icon, "");
  const target = questTarget();
  if (target && G.started && !G.won) add(target.x, target.y, "◆", "obj");
  const cardinals = [["N", -Math.PI / 2], ["E", 0], ["S", Math.PI / 2], ["W", Math.PI]];
  for (const [label, ang] of cardinals) {
    let rel = ang - player.dir;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) < 1.25) marks.push({ left: 50 + (rel / 1.25) * 48, label, cls: "" });
  }
  strip.innerHTML = marks
    .map((m) => `<span class="${m.cls}" style="left:${m.left.toFixed(1)}%">${m.label}</span>`)
    .join("");
}

export function updateHud() {
  $("hpFill").style.width = clamp(player.hp, 0, 100) + "%";
  $("enFill").style.width = clamp(player.energy, 0, 100) + "%";
  $("coins").textContent = player.coins;
  $("herbs").textContent = player.herbs;
  $("crystals").textContent = player.crystals;
  $("xp").textContent = player.xp;
  $("fish").textContent = player.fish;
  $("soup").textContent = player.soup;
  const seas = season();
  $("clock").textContent =
    `${dayLabel()} · ${seas.icon} ${seas.name} · ${G.weather}` +
    ` · ✦ ${G.discovered.size}/${LANDMARKS.length} landmarks` +
    ` · 🏆 ${G.achievements.size}`;
  const target = questTarget();
  $("questDist").textContent = target && G.started && !G.won
    ? `◆ ${Math.round(dist(player.x, player.y, target.x, target.y) / 10)}m to objective · follow the golden route`
    : "";
  drawCompass();
  drawMinimap();
}

// Shared map painting for minimap and big map: terrain blobs, fields,
// roads, river, lakes, then labels — so both maps match the world.
function paintMapBase(g, w, h, detail) {
  const sx = w / WORLD_W, sy = h / WORLD_H;
  g.fillStyle = "#79b657"; g.fillRect(0, 0, w, h);
  const blob = (x, y, rx, ry, c) => {
    g.fillStyle = c; g.beginPath(); g.ellipse(x * sx, y * sy, rx * sx, ry * sy, 0, 0, 6.29); g.fill();
  };
  blob(640, 830, 560, 470, "#4d8f4a");            // whisperpine forest
  blob(760, 330, 520, 360, "#9aa7ba");            // dawnspire rock
  blob(2720, 330, 430, 320, "#d8c69c");           // ondrel sandstone
  blob(1700, 1520, 470, 360, "#a5c96e");          // village meadow
  for (const f of world.fields) {
    g.fillStyle = f.c;
    g.fillRect((f.x - f.w / 2) * sx, (f.y - f.h / 2) * sy, f.w * sx, f.h * sy);
  }
  const strokePath = (pts, color, width, dash = []) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = "round"; g.lineJoin = "round";
    g.setLineDash(dash); g.beginPath();
    g.moveTo(pts[0][0] * sx, pts[0][1] * sy);
    pts.slice(1).forEach(([x, y]) => g.lineTo(x * sx, y * sy));
    g.stroke(); g.setLineDash([]);
  };
  for (const road of ROADS) strokePath(road, "#e3c491", detail ? 7 : 3);
  strokePath(RIVER, "#63bede", detail ? 9 : 4);
  blob(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, "#4aa8cf");
  blob(BAY.x, BAY.y, BAY.rx, BAY.ry, "#3f9ec4");
  // Terrain that reads at map scale: snow peaks, pine clusters, and the
  // tall structures (clock tower, windmill, elder tree) as icons.
  const tri = (x, y, wdt, hgt, c) => {
    g.fillStyle = c; g.beginPath();
    g.moveTo(x * sx - wdt / 2, y * sy); g.lineTo(x * sx, y * sy - hgt);
    g.lineTo(x * sx + wdt / 2, y * sy); g.closePath(); g.fill();
  };
  const peakScale = detail ? 1 : 0.55;
  for (const [px, py, pw, ph] of [[560, 420, 150, 86], [760, 360, 190, 116], [980, 430, 140, 78], [660, 250, 120, 66]]) {
    tri(px, py, pw * sx * 3.2 * peakScale + 12, ph * sy * 3.2 * peakScale + 8, "#8fa3b5");
    tri(px, py - ph * 0.7, pw * sx * 1.05 * peakScale + 4, ph * sy * 1.05 * peakScale + 3, "#ffffff");
  }
  g.fillStyle = "#2e6b3e";
  for (let i = 0; i < (detail ? 90 : 42); i++) {
    const a = i * 2.39996, r = 60 + (i * 53) % 430;
    const tx = 640 + Math.cos(a) * r, ty = 830 + Math.sin(a) * r * 0.82;
    g.beginPath(); g.arc(tx * sx, ty * sy, detail ? 4.4 : 2.4, 0, 6.29); g.fill();
  }
  g.textAlign = "center";
  if (detail) {
    g.font = "20px Trebuchet MS";
    g.fillText("🕰️", CLOCK_TOWER.x * sx, CLOCK_TOWER.y * sy);
    g.fillText("🌾", WINDMILL.x * sx, WINDMILL.y * sy);
    g.font = "800 12px Trebuchet MS";
    g.lineWidth = 3; g.strokeStyle = "rgba(20,28,48,.85)";
    for (const [label, mx, my] of [["Clock Tower", CLOCK_TOWER.x - 60, CLOCK_TOWER.y - 96],
                                   ["Windmill", WINDMILL.x, WINDMILL.y + 66],
                                   ["Elder Tree", ELDER_TREE.x - 225, ELDER_TREE.y + 46]]) {
      g.strokeText(label, mx * sx, my * sy);
      g.fillStyle = "#fff6dd"; g.fillText(label, mx * sx, my * sy);
    }
  }
  return { sx, sy, strokePath };
}

// The golden route: a dotted line from Wren to the quest objective,
// drawn on both maps and as a trail of light motes in the world itself.
export function routePoints() {
  const target = questTarget();
  if (!target || !G.started || G.won) return null;
  // Bend the route through the nearest road junction feel: one soft
  // midpoint keeps it from looking like a ruler across the lake.
  const midX = (player.x + target.x) / 2, midY = (player.y + target.y) / 2;
  return [[player.x, player.y], [midX, midY + 60], [target.x, target.y]];
}

function drawMinimap() {
  const { sx, sy, strokePath } = paintMapBase(mmx, mm.width, mm.height, false);
  const route = routePoints();
  if (route) {
    strokePath(route, "rgba(122,74,0,.8)", 6, [7, 5]);
    strokePath(route, "#ffd166", 3.8, [7, 5]);
  }
  mmx.textAlign = "center";
  for (const l of LANDMARKS) {
    const known = G.discovered.has(l.id);
    mmx.fillStyle = known ? "#ffd166" : "rgba(24,32,48,.55)";
    mmx.beginPath(); mmx.arc(l.x * sx, l.y * sy, known ? 7 : 5, 0, 6.29); mmx.fill();
    mmx.strokeStyle = "#4a2f00"; mmx.lineWidth = 1.6; mmx.stroke();
    if (known) {
      mmx.font = "900 12px Trebuchet MS";
      const short = l.name.split(" ")[0];
      mmx.lineWidth = 3; mmx.strokeStyle = "rgba(20,28,48,.9)";
      mmx.strokeText(short, l.x * sx, l.y * sy - 11);
      mmx.fillStyle = "#fff6dd";
      mmx.fillText(short, l.x * sx, l.y * sy - 11);
    }
  }
  const target = questTarget();
  if (target && G.started && !G.won) {
    mmx.fillStyle = "#ff8a3d";
    mmx.beginPath(); mmx.arc(target.x * sx, target.y * sy, 5.5, 0, 6.29); mmx.fill();
    mmx.strokeStyle = "#fff6dd"; mmx.lineWidth = 1.8; mmx.stroke();
  }
  mmx.fillStyle = "#ffffff";
  mmx.beginPath(); mmx.arc(player.x * sx, player.y * sy, 5, 0, 6.29); mmx.fill();
  mmx.strokeStyle = "#e07a3f"; mmx.lineWidth = 2.6; mmx.stroke();
  mmx.strokeStyle = "rgba(255,255,255,.55)"; mmx.lineWidth = 1.4;
  mmx.strokeRect(G.cam.x * sx, G.cam.y * sy, 1280 * sx, 720 * sy);
  if (daylight() < 0.3) { mmx.fillStyle = "rgba(16,24,54,.28)"; mmx.fillRect(0, 0, mm.width, mm.height); }
}

export function discoveryPct() {
  return Math.round((G.discovered.size / LANDMARKS.length) * 100);
}

export function drawBigMap() {
  const bm = $("bigmap"), g = bm.getContext("2d");
  const { sx, sy, strokePath } = paintMapBase(g, bm.width, bm.height, true);
  const route = routePoints();
  if (route) {
    strokePath(route, "rgba(122,74,0,.85)", 8, [10, 7]);
    strokePath(route, "#ffd166", 5, [10, 7]);
  }
  const target = questTarget();
  g.textAlign = "center";
  for (const l of LANDMARKS) {
    const known = G.discovered.has(l.id);
    const isObjective = target && dist(l.x, l.y, target.x, target.y) < 320;
    g.fillStyle = known ? "#ffd166" : "rgba(24,32,48,.55)";
    g.beginPath(); g.arc(l.x * sx, l.y * sy, known ? 14 : 11, 0, 6.29); g.fill();
    g.strokeStyle = "#4a2f00"; g.lineWidth = 2.4; g.stroke();
    g.font = "16px Trebuchet MS"; g.fillStyle = "#4a2f00";
    g.fillText(known ? l.icon : "?", l.x * sx, l.y * sy + 6);
    if (known) {
      g.font = "900 16px Trebuchet MS";
      g.lineWidth = 4; g.strokeStyle = "rgba(20,28,48,.9)";
      g.strokeText(l.name, l.x * sx, l.y * sy - 22);
      g.fillStyle = "#fff6dd"; g.fillText(l.name, l.x * sx, l.y * sy - 22);
      // The objective marker owns the space under its landmark; printing
      // "click to fast-travel" there too garbles both labels.
      if (!isObjective) {
        g.font = "700 11.5px Trebuchet MS";
        g.lineWidth = 3; g.strokeStyle = "rgba(20,28,48,.75)";
        g.strokeText("click to fast-travel", l.x * sx, l.y * sy + 32);
        g.fillStyle = "rgba(255,246,221,.95)";
        g.fillText("click to fast-travel", l.x * sx, l.y * sy + 32);
      }
    }
  }
  if (target && G.started && !G.won) {
    g.fillStyle = "#ff8a3d";
    g.beginPath(); g.arc(target.x * sx, target.y * sy, 10, 0, 6.29); g.fill();
    g.strokeStyle = "#fff6dd"; g.lineWidth = 3; g.stroke();
    g.font = "900 15px Trebuchet MS";
    g.lineWidth = 4; g.strokeStyle = "rgba(20,28,48,.95)";
    g.strokeText("◆ OBJECTIVE", target.x * sx, target.y * sy + 34);
    g.fillStyle = "#ffd166";
    g.fillText("◆ OBJECTIVE", target.x * sx, target.y * sy + 34);
  }
  g.fillStyle = "#ffffff";
  g.beginPath(); g.arc(player.x * sx, player.y * sy, 8, 0, 6.29); g.fill();
  g.strokeStyle = "#e07a3f"; g.lineWidth = 4; g.stroke();
  g.font = "900 13px Trebuchet MS"; g.fillStyle = "#fff6dd";
  g.fillText("WREN", player.x * sx, player.y * sy - 14);
  g.textAlign = "right"; g.font = "900 17px Trebuchet MS";
  g.fillText("N ↑", bm.width - 16, 28);
  g.textAlign = "left"; g.font = "800 14px Trebuchet MS";
  g.fillText(`Explored ${discoveryPct()}% · ${G.discovered.size}/${LANDMARKS.length} landmarks`, 16, bm.height - 14);
}

export function renderJournal() {
  $("journalList").innerHTML = QUESTS.map((q, i) =>
    `<li class="${i < G.stage ? "done" : i === G.stage ? "now" : "todo"}">` +
    `${i < G.stage ? "✓" : i === G.stage ? "◆" : "○"} ${q.title}` +
    ` <small style="font-size:12.5px;opacity:.85">${q.reward.replace("Reward: ", "· ")}</small></li>`,
  ).join("");
  $("journalFoot").textContent =
    `🗺 Explored ${discoveryPct()}% (${G.discovered.size}/${LANDMARKS.length}) · ` +
    `🪙 ${player.coins} · 🐟 ${G.fishCaught} fish · 🏆 ${G.achievements.size} achievements · ` +
    `⭐ ${player.xp} XP — J journal · Tab map · F photo`;
}

export function renderShop(onBuy) {
  const box = $("shopItems");
  box.innerHTML = "";
  for (const item of SHOP_ITEMS) {
    const btn = document.createElement("button");
    btn.className = "shopItem";
    const owned = (item.id === "lantern" && player.hasLantern) ||
                  (item.id === "boots" && player.hasBoots);
    btn.disabled = owned || player.coins < item.price;
    btn.innerHTML = `<span>${item.label} <small style="opacity:.8">— ${item.blurb}</small></span>` +
      `<b>${owned ? "owned ✓" : "🪙 " + item.price}</b>`;
    btn.onclick = () => onBuy(item);
    box.append(btn);
  }
  $("shopFoot").textContent =
    `You have 🪙 ${player.coins} coins · 🌿 ${player.herbs} herbs · 🫐 ${player.berries} berries · Esc to leave`;
}

export function showDialog(name, text) {
  $("dialogName").textContent = name;
  $("dialogText").textContent = text;
  $("dialog").style.display = "flex";
}

export function hideDialog() { $("dialog").style.display = "none"; }

export function setPrompt(html) {
  const prompt = $("prompt");
  prompt.innerHTML = html;
  prompt.style.display = html ? "block" : "none";
}
