// render-world.js — paints the valley itself on canvas: layered meadow,
// crop fields, dirt roads, animated lake/river/bay, waterfall, village
// houses with smoking chimneys, pine forest, ruins arches, the dawn
// shrine, harbor dock and lighthouse. Actors live in render-actors.js.

import { BAY, FISHING_DOCK, LAKE, LIGHTHOUSE, MARKET_STALL, RIVER, ROADS, SHRINE, WATERFALL, WORLD_H, WORLD_W } from "./config.js";
import { G, daylight, hourOfDay, world } from "./state.js";
import { clamp, lerp } from "./utils.js";

// Sun position drives shadow direction/length and warm light colour.
export function sunVector() {
  const h = hourOfDay();
  const t = clamp((h - 6) / 12, 0, 1);            // 06:00 east -> 18:00 west
  const elev = Math.sin(t * Math.PI);              // 0 at dawn/dusk, 1 noon
  return { dx: lerp(-1, 1, t), dy: 0.55, elev, warm: 1 - elev };
}

export function groundShadow(ctx, x, y, rx, ry) {
  const sun = sunVector();
  const len = lerp(1.9, 0.55, sun.elev) * (daylight() > 0.05 ? 1 : 0.35);
  ctx.fillStyle = `rgba(30,50,30,${0.16 + daylight() * 0.14})`;
  ctx.beginPath();
  ctx.ellipse(x + sun.dx * rx * len * 0.7, y + ry * 0.8, rx * len, ry, 0, 0, 6.29);
  ctx.fill();
}

function blob(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}

function strokePath(ctx, pts, color, width, dash = []) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke(); ctx.setLineDash([]);
}

function drawTerrain(ctx) {
  // Base meadow with large soft tonal patches per region.
  ctx.fillStyle = "#79b657"; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  blob(ctx, 640, 830, 580, 490, "#5da353");        // forest floor
  blob(ctx, 760, 330, 540, 380, "#8fa3b5");        // dawnspire rock
  blob(ctx, 760, 280, 380, 260, "#a7b8c9");        // peak cap
  blob(ctx, 2720, 330, 450, 340, "#d8c69c");       // ondrel sandstone
  blob(ctx, 1700, 1520, 500, 390, "#8cc163");      // village meadow
  blob(ctx, 2780, 1920, 470, 360, "#cbb98a");      // harbor sand
  blob(ctx, 2050, 800, 520, 380, "#84bb5e");       // north meadow
  // Sandy shores under lake and bay.
  blob(ctx, LAKE.x, LAKE.y, LAKE.rx + 34, LAKE.ry + 30, "#e3cfa0");
  blob(ctx, BAY.x, BAY.y, BAY.rx + 36, BAY.ry + 32, "#e3cfa0");
  // Crop fields with ploughed rows.
  for (const f of world.fields) {
    ctx.fillStyle = f.c;
    ctx.fillRect(f.x - f.w / 2, f.y - f.h / 2, f.w, f.h);
    ctx.strokeStyle = f.row; ctx.lineWidth = 5;
    for (let x = f.x - f.w / 2 + 16; x < f.x + f.w / 2; x += 30) {
      ctx.beginPath(); ctx.moveTo(x, f.y - f.h / 2 + 6);
      ctx.lineTo(x, f.y + f.h / 2 - 6); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(90,64,32,.5)"; ctx.lineWidth = 4;
    ctx.strokeRect(f.x - f.w / 2, f.y - f.h / 2, f.w, f.h);
  }
  // Dirt roads: dark edge, packed centre, pale wheel ruts.
  for (const road of ROADS) {
    strokePath(ctx, road, "#b98d58", 54);
    strokePath(ctx, road, "#e0bd85", 44);
    strokePath(ctx, road, "rgba(255,240,205,.55)", 7, [26, 34]);
  }
  // Ground detail: grass tufts and wildflowers.
  ctx.strokeStyle = "rgba(52,110,52,.75)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
  for (const gTuft of world.grassTufts) {
    const s = 9 * gTuft.s;
    ctx.beginPath();
    ctx.moveTo(gTuft.x, gTuft.y); ctx.lineTo(gTuft.x - 4 + gTuft.lean * 6, gTuft.y - s);
    ctx.moveTo(gTuft.x + 3, gTuft.y); ctx.lineTo(gTuft.x + 6 + gTuft.lean * 6, gTuft.y - s * 0.8);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#fff3b0";
    ctx.beginPath(); ctx.arc(f.x, f.y, f.s * 0.42, 0, 6.29); ctx.fill();
  }
}

function drawWater(ctx, t) {
  const sun = sunVector();
  const sparkle = (cx, cy, rx, ry, n) => {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + sun.elev * 0.4})`;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.29 + Math.sin(t * 0.7 + i) * 0.3;
      const r = 0.35 + ((i * 37) % 60) / 100;
      const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
      const w = 12 + 10 * Math.sin(t * 2.2 + i * 1.7);
      ctx.fillRect(x - w / 2, y, w, 2.6);
    }
  };
  // River with foam edges.
  strokePath(ctx, RIVER, "#4aa8cf", 92);
  strokePath(ctx, RIVER, "#63bede", 76);
  strokePath(ctx, RIVER, "rgba(255,255,255,.5)", 5, [18, 42]);
  // Lake and bay: gradient body, foam rim, sun glints, jumping fish.
  for (const body of [LAKE, BAY]) {
    const grad = ctx.createRadialGradient(body.x, body.y, 40, body.x, body.y, body.rx);
    grad.addColorStop(0, "#7cc7e8"); grad.addColorStop(1, "#3f9ec4");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(body.x, body.y, body.rx, body.ry, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 4;
    ctx.setLineDash([22, 30]); ctx.lineDashOffset = -t * 26;
    ctx.beginPath(); ctx.ellipse(body.x, body.y, body.rx - 7, body.ry - 7, 0, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
    sparkle(body.x, body.y, body.rx, body.ry, 16);
  }
  // A fish arcs out of Mirrorlake every few seconds.
  const fishT = (t % 7) / 7;
  if (fishT < 0.16) {
    const p = fishT / 0.16;
    const fx = LAKE.x - 90 + p * 130, fy = LAKE.y + 40 - Math.sin(p * Math.PI) * 52;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate((p - 0.5) * 1.6);
    ctx.fillStyle = "#cfe8f5";
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 6, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-22, -7); ctx.lineTo(-22, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(LAKE.x - 90, LAKE.y + 44, 16 + p * 22, 6 + p * 8, 0, 0, 6.29); ctx.stroke();
  }
  // Expanding ripples where things touch the water.
  for (const r of world.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - r.age / r.life)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, 8 + r.age * 42, 4 + r.age * 20, 0, 0, 6.29); ctx.stroke();
  }
  drawWaterfall(ctx, t);
}

function drawWaterfall(ctx, t) {
  const { x, y, poolX, poolY } = WATERFALL;
  blob(ctx, poolX, poolY, 92, 52, "#63bede");
  blob(ctx, poolX, poolY, 66, 36, "#7cc7e8");
  const grad = ctx.createLinearGradient(x, y, x, poolY);
  grad.addColorStop(0, "rgba(200,238,255,.95)");
  grad.addColorStop(1, "rgba(120,200,240,.85)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 30, y); ctx.lineTo(x + 30, y);
  ctx.lineTo(poolX + 44, poolY); ctx.lineTo(poolX - 44, poolY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 3.4;
  for (let i = 0; i < 5; i++) {
    const fx = x - 24 + i * 12, off = (t * 260 + i * 47) % (poolY - y);
    ctx.beginPath(); ctx.moveTo(fx, y + off); ctx.lineTo(fx + 4, y + off + 34); ctx.stroke();
  }
  // Mist where the falls land.
  for (let i = 0; i < 6; i++) {
    const mx = poolX + Math.sin(t * 1.3 + i * 2.1) * 40;
    const my = poolY - 8 - ((t * 22 + i * 13) % 42);
    ctx.fillStyle = "rgba(255,255,255,.28)";
    ctx.beginPath(); ctx.arc(mx, my, 15 + i * 2, 0, 6.29); ctx.fill();
  }
}

function drawHouse(ctx, house, t) {
  const { x, y, w, h } = house;
  groundShadow(ctx, x, y + h / 2, w * 0.62, 17);
  ctx.fillStyle = house.wall;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = "rgba(90,64,32,.45)"; ctx.lineWidth = 3;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  // Roof with ridge and shingle lines.
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14, y - h / 2 + 6);
  ctx.lineTo(x, y - h / 2 - 52);
  ctx.lineTo(x + w / 2 + 14, y - h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.22)"; ctx.lineWidth = 2.4;
  for (let i = 1; i <= 3; i++) {
    const yy = y - h / 2 + 6 - i * 13, inset = i * (w / 2 + 14) / 4.4;
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 14 + inset, yy);
    ctx.lineTo(x + w / 2 + 14 - inset, yy); ctx.stroke();
  }
  if (house.chimney) {
    ctx.fillStyle = "#9a8a7a";
    ctx.fillRect(x + w / 4, y - h / 2 - 46, 17, 34);
  }
  // Door, glowing windows (brighter at dusk), flower box.
  const glow = 0.35 + (1 - daylight()) * 0.65;
  ctx.fillStyle = "#7a4a28";
  ctx.beginPath();
  ctx.roundRect(x - 15, y + h / 2 - 48, 30, 48, [13, 13, 0, 0]); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(x + 8, y + h / 2 - 24, 3.2, 0, 6.29); ctx.fill();
  for (const wx of [x - w / 2 + 16, x + w / 2 - 38]) {
    ctx.fillStyle = `rgba(255,209,102,${glow})`;
    ctx.fillRect(wx, y - 8, 22, 26);
    ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 3; ctx.strokeRect(wx, y - 8, 22, 26);
    ctx.beginPath(); ctx.moveTo(wx + 11, y - 8); ctx.lineTo(wx + 11, y + 18); ctx.stroke();
  }
  ctx.fillStyle = "#ff8fab";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(x - 22 + i * 11, y + h / 2 + 5, 4, 0, 6.29); ctx.fill();
  }
}

function drawTree(ctx, tree, t) {
  const sway = Math.sin(t * 0.9 + tree.sway) * 2.4;
  groundShadow(ctx, tree.x, tree.y + 8, 30 * tree.s, 9 * tree.s);
  ctx.fillStyle = "#7a4a28";
  ctx.fillRect(tree.x - 5 * tree.s, tree.y - 16 * tree.s, 10 * tree.s, 22 * tree.s);
  const cx = tree.x + sway, topY = tree.y - 30 * tree.s;
  if (tree.kind === "pine") {
    const greens = ["#2e6b3e", "#35784a", "#3f8a55"];
    for (let i = 0; i < 3; i++) {
      const wHalf = (44 - i * 11) * tree.s, baseY = topY + 26 * tree.s - i * 30 * tree.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(cx - wHalf, baseY);
      ctx.lineTo(cx + sway * i * 0.5, baseY - 52 * tree.s);
      ctx.lineTo(cx + wHalf, baseY);
      ctx.closePath(); ctx.fill();
    }
  } else if (tree.kind === "dead") {
    ctx.strokeStyle = "#6b5a4a"; ctx.lineWidth = 5 * tree.s; ctx.lineCap = "round";
    for (const [dx, dy] of [[-30, -52], [0, -66], [30, -48], [-18, -38], [20, -34]]) {
      ctx.beginPath(); ctx.moveTo(tree.x, topY + 8);
      ctx.lineTo(cx + dx * tree.s, topY + dy * tree.s); ctx.stroke();
    }
  } else {
    const palette = {
      round: ["#4d9448", "#5da855", "#74bd63"],
      sakura: ["#e89bb8", "#f2aec6", "#f8c8da"],
      autumn: ["#d97c3a", "#e8934a", "#f0aa5e"],
    }[tree.kind];
    const blobs = [[0, -34, 40], [-30, -14, 30], [30, -14, 30], [0, -6, 34]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.arc(cx + dx * tree.s, topY + dy * tree.s + 26 * tree.s, r * tree.s, 0, 6.29);
      ctx.fill();
    });
    ctx.fillStyle = "rgba(255,255,255,.16)";
    ctx.beginPath(); ctx.arc(cx - 14 * tree.s, topY - 30 * tree.s, 17 * tree.s, 0, 6.29); ctx.fill();
  }
}

function drawRuins(ctx) {
  // Broken arches and fallen columns of Ondrel.
  const arches = [[2620, 280], [2720, 250], [2820, 290], [2670, 420], [2780, 430]];
  for (const [x, y] of arches) {
    groundShadow(ctx, x, y + 34, 52, 12);
    ctx.fillStyle = "#c9b18c";
    ctx.fillRect(x - 46, y - 30, 20, 66);
    ctx.fillRect(x + 26, y - 30, 20, 66);
    ctx.beginPath(); ctx.arc(x, y - 30, 46, Math.PI, 0); ctx.lineTo(x + 46, y - 12);
    ctx.lineTo(x + 26, y - 12); ctx.arc(x, y - 30, 26, 0, Math.PI, true);
    ctx.lineTo(x - 46, y - 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,70,40,.5)"; ctx.lineWidth = 2.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(x - 46, y - 8 + i * 18); ctx.lineTo(x - 26, y - 8 + i * 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 26, y - 8 + i * 18); ctx.lineTo(x + 46, y - 8 + i * 18); ctx.stroke();
    }
    // Vines creeping over the stone.
    ctx.fillStyle = "#5da353";
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(x - 40 + (i * 29) % 84, y - 58 + (i * 17) % 44, 8, 0, 6.29); ctx.fill();
    }
  }
  for (const [x, y, rot] of [[2580, 350, 0.4], [2860, 360, -0.3], [2720, 500, 0.15]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = "#bfa87e"; ctx.fillRect(-52, -13, 104, 26);
    ctx.strokeStyle = "rgba(90,70,40,.5)"; ctx.lineWidth = 2.4;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 15, -13); ctx.lineTo(i * 15, 13); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawShrine(ctx, t) {
  const { x, y } = SHRINE;
  const lit = G.stage >= 5 || G.won;
  groundShadow(ctx, x, y + 44, 84, 16);
  // Stone circle platform and pillars.
  blob(ctx, x, y + 26, 96, 40, "#9aa7ba");
  blob(ctx, x, y + 20, 82, 33, "#b6c2d2");
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.29 + 0.4;
    const px = x + Math.cos(a) * 74, py = y + 18 + Math.sin(a) * 30;
    ctx.fillStyle = "#8d9cb2"; ctx.fillRect(px - 8, py - 58, 16, 58);
    ctx.fillStyle = "#aebdd0"; ctx.fillRect(px - 11, py - 66, 22, 10);
  }
  // The sun-crystal heart: dim stone, or a small captive dawn.
  const pulse = 1 + Math.sin(t * 2.4) * 0.08;
  if (lit) {
    const glow = ctx.createRadialGradient(x, y - 44, 6, x, y - 44, 150);
    glow.addColorStop(0, "rgba(255,214,120,.75)");
    glow.addColorStop(1, "rgba(255,214,120,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - 44, 150, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = lit ? "#ffd166" : "#7d8aa0";
  ctx.beginPath();
  ctx.moveTo(x, y - 44 - 34 * pulse); ctx.lineTo(x + 19 * pulse, y - 44);
  ctx.lineTo(x, y - 44 + 30 * pulse); ctx.lineTo(x - 19 * pulse, y - 44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? "#fff3c4" : "#9fb0c4";
  ctx.beginPath();
  ctx.moveTo(x, y - 44 - 34 * pulse); ctx.lineTo(x + 9 * pulse, y - 44);
  ctx.lineTo(x, y - 44 + 14 * pulse); ctx.lineTo(x - 9 * pulse, y - 44);
  ctx.closePath(); ctx.fill();
}

function drawHarbor(ctx, t) {
  // Wooden dock reaching into the bay, crates, barrels and a moored boat.
  ctx.fillStyle = "#9a6b40";
  ctx.fillRect(FISHING_DOCK.x - 26, FISHING_DOCK.y - 90, 52, 150);
  ctx.strokeStyle = "rgba(70,44,20,.55)"; ctx.lineWidth = 3;
  for (let y = FISHING_DOCK.y - 84; y < FISHING_DOCK.y + 58; y += 18) {
    ctx.beginPath(); ctx.moveTo(FISHING_DOCK.x - 26, y);
    ctx.lineTo(FISHING_DOCK.x + 26, y); ctx.stroke();
  }
  for (const [x, y] of [[2590, 1900], [2630, 1930], [2596, 1960]]) {
    ctx.fillStyle = "#b98d58"; ctx.fillRect(x - 17, y - 17, 34, 34);
    ctx.strokeStyle = "#7a5a30"; ctx.lineWidth = 3; ctx.strokeRect(x - 17, y - 17, 34, 34);
    ctx.beginPath(); ctx.moveTo(x - 17, y - 17); ctx.lineTo(x + 17, y + 17); ctx.stroke();
  }
  // Boat bobbing beside the dock.
  const bob = Math.sin(t * 1.6) * 4;
  ctx.save(); ctx.translate(2760, 2020 + bob); ctx.rotate(Math.sin(t * 1.1) * 0.045);
  ctx.fillStyle = "#8a5a34";
  ctx.beginPath(); ctx.moveTo(-62, 0); ctx.lineTo(62, 0); ctx.lineTo(42, 26);
  ctx.lineTo(-42, 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f3e5c8"; ctx.fillRect(-46, -8, 92, 10);
  ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -78); ctx.stroke();
  ctx.fillStyle = "#fff8e7";
  ctx.beginPath(); ctx.moveTo(3, -76); ctx.lineTo(3, -14); ctx.lineTo(46, -14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e07a3f";
  ctx.beginPath(); ctx.moveTo(0, -78); ctx.lineTo(26, -70); ctx.lineTo(0, -62);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  drawLighthouse(ctx, t);
}

function drawLighthouse(ctx, t) {
  const { x, y } = LIGHTHOUSE;
  groundShadow(ctx, x, y + 10, 46, 13);
  // Striped tower on its rocky point.
  blob(ctx, x, y + 16, 78, 34, "#8d9cb2");
  for (let i = 0; i < 5; i++) {
    const wHalf = 30 - i * 3.2, baseY = y + 8 - i * 34;
    ctx.fillStyle = i % 2 ? "#e8e2d4" : "#d95f4e";
    ctx.beginPath();
    ctx.moveTo(x - wHalf, baseY); ctx.lineTo(x - wHalf + 3.2, baseY - 34);
    ctx.lineTo(x + wHalf - 3.2, baseY - 34); ctx.lineTo(x + wHalf, baseY);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#33415c"; ctx.fillRect(x - 20, y - 196, 40, 14);
  const lampY = y - 208;
  const night = 1 - daylight();
  ctx.fillStyle = night > 0.4 ? "#ffe9a8" : "#b8c8d8";
  ctx.fillRect(x - 13, lampY - 12, 26, 24);
  ctx.fillStyle = "#33415c";
  ctx.beginPath(); ctx.moveTo(x - 20, lampY - 12); ctx.lineTo(x, lampY - 38);
  ctx.lineTo(x + 20, lampY - 12); ctx.closePath(); ctx.fill();
  // Rotating beam after dusk: two soft wedges sweeping the bay.
  if (night > 0.25) {
    for (const flip of [0, Math.PI]) {
      const ang = t * 0.45 + flip;
      const grad = ctx.createRadialGradient(x, lampY, 10, x, lampY, 560);
      grad.addColorStop(0, `rgba(255,233,168,${0.72 * night})`);
      grad.addColorStop(1, "rgba(255,233,168,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(x, lampY);
      ctx.arc(x, lampY, 620, ang - 0.17, ang + 0.17);
      ctx.closePath(); ctx.fill();
    }
    const halo = ctx.createRadialGradient(x, lampY, 2, x, lampY, 90);
    halo.addColorStop(0, `rgba(255,240,190,${0.8 * night})`);
    halo.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, lampY, 90, 0, 6.29); ctx.fill();
  }
}

function drawMarketStall(ctx, t) {
  const { x, y } = MARKET_STALL;
  groundShadow(ctx, x, y + 42, 76, 14);
  ctx.fillStyle = "#9a6b40"; ctx.fillRect(x - 66, y - 6, 132, 44);
  ctx.fillStyle = "#b98d58"; ctx.fillRect(x - 66, y - 14, 132, 12);
  // Striped awning.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? "#f3e5c8" : "#d95f4e";
    ctx.beginPath();
    ctx.moveTo(x - 78 + i * 26, y - 52);
    ctx.lineTo(x - 52 + i * 26, y - 52);
    ctx.lineTo(x - 46 + i * 26, y - 22);
    ctx.lineTo(x - 72 + i * 26, y - 22);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 5;
  for (const px of [x - 72, x + 72]) {
    ctx.beginPath(); ctx.moveTo(px, y - 52); ctx.lineTo(px, y + 38); ctx.stroke();
  }
  // Goods: bread loaves, berries, jars, hanging lanterns.
  ctx.fillStyle = "#e0aa5e";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(x - 48 + i * 24, y - 20, 11, 7, 0, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = "#7a4a9e";
  for (let i = 0; i < 7; i++) {
    ctx.beginPath(); ctx.arc(x + 30 + (i % 3) * 12, y - 24 + Math.floor(i / 3) * 9, 5.5, 0, 6.29); ctx.fill();
  }
  const sway = Math.sin(t * 1.8) * 3;
  for (const lx of [x - 60, x + 60]) {
    ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx, y - 50); ctx.lineTo(lx + sway, y - 34); ctx.stroke();
    ctx.fillStyle = daylight() < 0.6 ? "#ffd98a" : "#e8c98a";
    ctx.beginPath(); ctx.ellipse(lx + sway, y - 26, 7, 9, 0, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = "#4a2f00"; ctx.font = "900 15px Trebuchet MS"; ctx.textAlign = "center";
  ctx.fillText("MARKET", x, y + 24);
}

function drawProps(ctx, t) {
  for (const rock of world.rocks) {
    groundShadow(ctx, rock.x, rock.y + 6, 20 * rock.s, 6 * rock.s);
    ctx.fillStyle = "#9aa7ba";
    ctx.beginPath(); ctx.ellipse(rock.x, rock.y, 19 * rock.s, 14 * rock.s, rock.rot, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#b6c2d2";
    ctx.beginPath(); ctx.ellipse(rock.x - 5 * rock.s, rock.y - 5 * rock.s, 11 * rock.s, 8 * rock.s, rock.rot, 0, 6.29); ctx.fill();
  }
  for (const m of world.mushrooms) {
    const glow = 0.5 + Math.sin(t * 2 + m.glow) * 0.3;
    ctx.fillStyle = `rgba(150,220,255,${0.35 * glow + (1 - daylight()) * 0.3})`;
    ctx.beginPath(); ctx.arc(m.x, m.y - 6 * m.s, 13 * m.s, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#e8f4ff"; ctx.fillRect(m.x - 2.4 * m.s, m.y - 7 * m.s, 4.8 * m.s, 8 * m.s);
    ctx.fillStyle = "#5ab8d8";
    ctx.beginPath(); ctx.ellipse(m.x, m.y - 8 * m.s, 8.5 * m.s, 5.5 * m.s, 0, Math.PI, 0); ctx.fill();
  }
  for (const fence of world.fences) {
    ctx.fillStyle = "#9a6b40";
    ctx.fillRect(fence.x - 4, fence.y - 26, 8, 30);
    ctx.fillRect(fence.x - 28, fence.y - 20, 56, 6);
    ctx.fillRect(fence.x - 28, fence.y - 9, 56, 6);
  }
  for (const lamp of world.lamps) {
    ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y + 34); ctx.lineTo(lamp.x, lamp.y - 30); ctx.stroke();
    const lit = daylight() < 0.65;
    if (lit) {
      const flicker = 0.85 + Math.sin(t * 9 + lamp.flicker) * 0.15;
      const halo = ctx.createRadialGradient(lamp.x, lamp.y - 38, 2, lamp.x, lamp.y - 38, 74);
      halo.addColorStop(0, `rgba(255,214,140,${0.55 * flicker})`);
      halo.addColorStop(1, "rgba(255,214,140,0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 38, 74, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = lit ? "#ffe3a3" : "#cfd8e4";
    ctx.beginPath(); ctx.ellipse(lamp.x, lamp.y - 38, 8, 11, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#4a3a28"; ctx.fillRect(lamp.x - 9, lamp.y - 52, 18, 5);
  }
  for (const sign of world.signposts) {
    groundShadow(ctx, sign.x, sign.y + 4, 20, 6);
    ctx.fillStyle = "#7a4a28"; ctx.fillRect(sign.x - 4, sign.y - 44, 8, 48);
    const signText = sign.label.replace(" Village", "").replace(" Forest", "").toUpperCase();
    ctx.font = "900 12.5px Trebuchet MS";
    const boardW = ctx.measureText(signText).width + 26;
    ctx.fillStyle = "#c99e62";
    ctx.beginPath(); ctx.roundRect(sign.x - boardW / 2, sign.y - 66, boardW, 26, 7); ctx.fill();
    ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(sign.x - boardW / 2, sign.y - 66, boardW, 26, 7); ctx.stroke();
    ctx.fillStyle = "#4a2f00"; ctx.textAlign = "center";
    ctx.fillText(signText, sign.x, sign.y - 48);
  }
  for (const fire of world.campfires) {
    blob(ctx, fire.x, fire.y + 8, 34, 13, "rgba(60,44,30,.55)");
    ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 6; ctx.lineCap = "round";
    for (const rot of [0.5, -0.5, 1.2]) {
      ctx.beginPath();
      ctx.moveTo(fire.x - Math.cos(rot) * 20, fire.y + 8 - Math.sin(rot) * 7);
      ctx.lineTo(fire.x + Math.cos(rot) * 20, fire.y + 8 + Math.sin(rot) * 7);
      ctx.stroke();
    }
    const flicker = 1 + Math.sin(t * 11 + fire.phase) * 0.16;
    const halo = ctx.createRadialGradient(fire.x, fire.y - 12, 2, fire.x, fire.y - 12, 86);
    halo.addColorStop(0, `rgba(255,170,80,${0.34 + (1 - daylight()) * 0.3})`);
    halo.addColorStop(1, "rgba(255,170,80,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(fire.x, fire.y - 12, 86, 0, 6.29); ctx.fill();
    for (const [wHalf, hgt, color] of [[15, 40, "#e07a3f"], [10, 30, "#f5a84a"], [5.5, 19, "#ffe3a3"]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(fire.x - wHalf, fire.y + 6);
      ctx.quadraticCurveTo(fire.x - wHalf * 0.4, fire.y - hgt * 0.55 * flicker,
        fire.x + Math.sin(t * 7 + fire.phase) * 3, fire.y - hgt * flicker);
      ctx.quadraticCurveTo(fire.x + wHalf * 0.4, fire.y - hgt * 0.55 * flicker,
        fire.x + wHalf, fire.y + 6);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawPickups(ctx, t) {
  for (const herb of world.herbs) {
    if (herb.taken) continue;
    const bob = Math.sin(t * 2.6 + herb.glow) * 3;
    const halo = ctx.createRadialGradient(herb.x, herb.y - 10, 2, herb.x, herb.y - 10, 34);
    halo.addColorStop(0, "rgba(170,220,255,.65)"); halo.addColorStop(1, "rgba(170,220,255,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(herb.x, herb.y - 10, 34, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#7ac74f"; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath(); ctx.moveTo(herb.x + dx, herb.y + 8);
      ctx.quadraticCurveTo(herb.x + dx * 1.6, herb.y - 8, herb.x + dx * 2, herb.y - 18 + bob);
      ctx.stroke();
    }
    ctx.fillStyle = "#cfeaff"; ctx.font = "15px Trebuchet MS"; ctx.textAlign = "center";
    ctx.fillText("🌿", herb.x, herb.y - 20 + bob);
  }
  for (const crystal of world.crystals) {
    if (crystal.taken) continue;
    const bob = Math.sin(t * 2.2 + crystal.glow) * 4;
    const halo = ctx.createRadialGradient(crystal.x, crystal.y - 14, 2, crystal.x, crystal.y - 14, 46);
    halo.addColorStop(0, "rgba(255,209,102,.7)"); halo.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(crystal.x, crystal.y - 14, 46, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(crystal.x, crystal.y - 36 + bob); ctx.lineTo(crystal.x + 13, crystal.y - 12 + bob);
    ctx.lineTo(crystal.x, crystal.y + 8 + bob); ctx.lineTo(crystal.x - 13, crystal.y - 12 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.moveTo(crystal.x, crystal.y - 36 + bob); ctx.lineTo(crystal.x + 6, crystal.y - 12 + bob);
    ctx.lineTo(crystal.x, crystal.y + 2 + bob); ctx.lineTo(crystal.x - 6, crystal.y - 12 + bob);
    ctx.closePath(); ctx.fill();
  }
  for (const coin of world.coins) {
    if (coin.taken) continue;
    const squash = Math.abs(Math.cos(t * 3 + coin.spin));
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.ellipse(coin.x, coin.y - 8, 8 * squash + 1.6, 9, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#c9922e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(coin.x, coin.y - 8, 5 * squash + 1, 6, 0, 0, 6.29); ctx.stroke();
  }
  for (const berry of world.berries) {
    if (berry.taken) continue;
    ctx.fillStyle = "#3f7a3a";
    ctx.beginPath(); ctx.arc(berry.x, berry.y - 8, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#4d9448";
    ctx.beginPath(); ctx.arc(berry.x - 7, berry.y - 15, 11, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#8a4a9e";
    for (const [dx, dy] of [[-9, -12], [2, -19], [10, -8], [-3, -4], [7, -15]]) {
      ctx.beginPath(); ctx.arc(berry.x + dx, berry.y + dy, 4.4, 0, 6.29); ctx.fill();
    }
  }
}

// Whole-world pass; main.js culls by translating the camera first, and
// the canvas clips whatever falls outside the view.
export function drawWorld(ctx, t) {
  drawTerrain(ctx);
  drawWater(ctx, t);
  drawRuins(ctx);
  drawShrine(ctx, t);
  drawHarbor(ctx, t);
  for (const house of world.houses) drawHouse(ctx, house, t);
  drawMarketStall(ctx, t);
  drawProps(ctx, t);
  drawPickups(ctx, t);
  for (const tree of world.trees) drawTree(ctx, tree, t);
}
