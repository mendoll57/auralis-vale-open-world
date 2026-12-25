// render-world.js — paints the valley itself on canvas: layered meadow,
// crop fields, dirt roads, animated lake/river/bay, waterfall, village
// houses with smoking chimneys, pine forest, ruins arches, the dawn
// shrine, harbor dock and lighthouse. Actors live in render-actors.js.

import { BAY, CLOCK_TOWER, ELDER_TREE, FISHING_DOCK, LAKE, LANDMARKS, LIGHTHOUSE, MARKET_STALL, RIVER, ROADS, SHRINE, VIEW_H, VIEW_W, WATERFALL, WINDMILL, WORLD_H, WORLD_W } from "./config.js";
import { G, daylight, hourOfDay, player, world } from "./state.js";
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

// View culling: the valley is far bigger than the frame, so scenery
// outside the camera (plus a margin for tall roofs and canopies) is
// skipped instead of painted and clipped every frame.
export function inView(x, y, pad = 180) {
  return x > G.cam.x - pad && x < G.cam.x + VIEW_W + pad &&
         y > G.cam.y - pad && y < G.cam.y + VIEW_H + pad;
}

// A long raking shadow thrown away from the sun: the cheapest honest
// depth cue there is. Morning/evening shadows stretch, noon ones pool.
export function longShadow(ctx, x, y, w, height) {
  const sun = sunVector();
  const stretch = (1.25 - sun.elev) * height * (daylight() > 0.05 ? 1 : 0.3);
  const dx = -sun.dx * stretch, dy = stretch * 0.34;
  ctx.fillStyle = `rgba(28,48,34,${0.13 + daylight() * 0.13})`;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x + w / 2 + dx, y + dy);
  ctx.lineTo(x - w / 2 + dx, y + dy);
  ctx.closePath(); ctx.fill();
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
  // Tonal patches so the meadow reads as terrain, not a flat fill.
  for (const patch of world.patches) {
    if (!inView(patch.x, patch.y, 260)) continue;
    blob(ctx, patch.x, patch.y, patch.rx, patch.ry, patch.c);
  }
  // Sunpetal plaza: cobbled ellipse the lane, market and tower share.
  blob(ctx, 1700, 1520, 300, 196, "#d9c49a");
  blob(ctx, 1700, 1520, 272, 172, "#e4d2a8");
  ctx.strokeStyle = "rgba(150,118,74,.4)"; ctx.lineWidth = 2.4;
  for (let ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    ctx.ellipse(1700, 1520, ring * 66, ring * 42, 0, 0, 6.29); ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.29;
    ctx.beginPath();
    ctx.moveTo(1700 + Math.cos(a) * 60, 1520 + Math.sin(a) * 38);
    ctx.lineTo(1700 + Math.cos(a) * 268, 1520 + Math.sin(a) * 170);
    ctx.stroke();
  }
  // Crop fields: ploughed rows with actual crop heads standing in them.
  for (const f of world.fields) {
    if (!inView(f.x, f.y, 340)) continue;
    ctx.fillStyle = f.c;
    ctx.fillRect(f.x - f.w / 2, f.y - f.h / 2, f.w, f.h);
    ctx.strokeStyle = f.row; ctx.lineWidth = 5;
    for (let x = f.x - f.w / 2 + 16; x < f.x + f.w / 2; x += 30) {
      ctx.beginPath(); ctx.moveTo(x, f.y - f.h / 2 + 6);
      ctx.lineTo(x, f.y + f.h / 2 - 6); ctx.stroke();
    }
    for (let x = f.x - f.w / 2 + 16; x < f.x + f.w / 2; x += 30) {
      for (let y = f.y - f.h / 2 + 18; y < f.y + f.h / 2 - 8; y += 26) {
        const jx = Math.sin(x * 12.9 + y * 7.7) * 4;
        ctx.strokeStyle = "rgba(90,130,40,.85)"; ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x + jx, y + 6); ctx.lineTo(x + jx - 4, y - 7);
        ctx.moveTo(x + jx, y + 6); ctx.lineTo(x + jx + 4, y - 8);
        ctx.stroke();
        ctx.fillStyle = "#f0d488";
        ctx.beginPath(); ctx.arc(x + jx, y - 9, 3.4, 0, 6.29); ctx.fill();
      }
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
    if (!inView(gTuft.x, gTuft.y, 40)) continue;
    const s = 9 * gTuft.s;
    ctx.beginPath();
    ctx.moveTo(gTuft.x, gTuft.y); ctx.lineTo(gTuft.x - 4 + gTuft.lean * 6, gTuft.y - s);
    ctx.moveTo(gTuft.x + 3, gTuft.y); ctx.lineTo(gTuft.x + 6 + gTuft.lean * 6, gTuft.y - s * 0.8);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    if (!inView(f.x, f.y, 40)) continue;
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
  if (!inView(x, y, 260)) return;
  // Oblique extrusion: a shaded side wall and roof gable offset up-right
  // lift the cottage off the ground plane, and the sun throws it a long
  // shadow. Flat front + visible side = storybook depth.
  const dx = 22, dy = -16;
  longShadow(ctx, x, y + h / 2, w + 30, 120);
  groundShadow(ctx, x, y + h / 2, w * 0.62, 17);
  // Side wall (darker) and its window.
  ctx.fillStyle = "#d8c6a4";
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - h / 2); ctx.lineTo(x + w / 2 + dx, y - h / 2 + dy);
  ctx.lineTo(x + w / 2 + dx, y + h / 2 + dy); ctx.lineTo(x + w / 2, y + h / 2);
  ctx.closePath(); ctx.fill();
  const glowSide = 0.3 + (1 - daylight()) * 0.7;
  ctx.fillStyle = `rgba(255,209,102,${glowSide})`;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 + 5, y - 4); ctx.lineTo(x + w / 2 + dx - 3, y - 4 + dy * 0.8);
  ctx.lineTo(x + w / 2 + dx - 3, y + 20 + dy * 0.8); ctx.lineTo(x + w / 2 + 5, y + 20);
  ctx.closePath(); ctx.fill();
  // Front wall with timber framing.
  ctx.fillStyle = house.wall;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = "rgba(122,84,44,.55)"; ctx.lineWidth = 4;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  ctx.lineWidth = 3;
  for (const fx of [x - w / 2, x + w / 2]) {
    ctx.beginPath(); ctx.moveTo(fx, y - h / 2); ctx.lineTo(fx, y + h / 2); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x - w / 2, y - h / 2 + 12);
  ctx.lineTo(x + w / 2, y - h / 2 + 12); ctx.stroke();
  // Roof: shaded side slope first, then the front slope with shingles,
  // a pale ridge cap and scalloped eaves.
  ctx.fillStyle = "rgba(0,0,0,.28)";
  ctx.beginPath();
  ctx.moveTo(x + w / 2 + 14, y - h / 2 + 6);
  ctx.lineTo(x + dx, y - h / 2 - 52 + dy);
  ctx.lineTo(x + w / 2 + 14 + dx, y - h / 2 + 6 + dy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14, y - h / 2 + 6);
  ctx.lineTo(x, y - h / 2 - 52);
  ctx.lineTo(x + w / 2 + 14, y - h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14, y - h / 2 + 6);
  ctx.lineTo(x, y - h / 2 - 52); ctx.lineTo(x, y - h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.22)"; ctx.lineWidth = 2.4;
  for (let i = 1; i <= 3; i++) {
    const yy = y - h / 2 + 6 - i * 13, inset = i * (w / 2 + 14) / 4.4;
    ctx.beginPath(); ctx.moveTo(x - w / 2 - 14 + inset, yy);
    ctx.lineTo(x + w / 2 + 14 - inset, yy); ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,248,231,.85)";
  ctx.beginPath(); ctx.arc(x, y - h / 2 - 52, 5.5, 0, 6.29); ctx.fill();
  if (house.chimney) {
    ctx.fillStyle = "#8a7a68";
    ctx.fillRect(x + w / 4 + 4, y - h / 2 - 50, 17, 36);
    ctx.fillStyle = "#9a8a7a";
    ctx.fillRect(x + w / 4, y - h / 2 - 54, 17, 36);
    ctx.fillStyle = "#6e5f4f"; ctx.fillRect(x + w / 4 - 2, y - h / 2 - 58, 21, 6);
  }
  // Door under a striped awning, glowing windows, flower box, lantern.
  const glow = 0.35 + (1 - daylight()) * 0.65;
  ctx.fillStyle = "#7a4a28";
  ctx.beginPath();
  ctx.roundRect(x - 15, y + h / 2 - 48, 30, 48, [13, 13, 0, 0]); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(x + 8, y + h / 2 - 24, 3.2, 0, 6.29); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? "#f3e5c8" : house.roof;
    ctx.beginPath();
    ctx.moveTo(x - 30 + i * 15, y + h / 2 - 56);
    ctx.lineTo(x - 15 + i * 15, y + h / 2 - 56);
    ctx.lineTo(x - 12 + i * 15, y + h / 2 - 42);
    ctx.lineTo(x - 27 + i * 15, y + h / 2 - 42);
    ctx.closePath(); ctx.fill();
  }
  for (const wx of [x - w / 2 + 16, x + w / 2 - 38]) {
    ctx.fillStyle = `rgba(255,209,102,${glow})`;
    ctx.fillRect(wx, y - 8, 22, 26);
    ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 3; ctx.strokeRect(wx, y - 8, 22, 26);
    ctx.beginPath(); ctx.moveTo(wx + 11, y - 8); ctx.lineTo(wx + 11, y + 18); ctx.stroke();
    ctx.fillStyle = "#7a4a28"; ctx.fillRect(wx - 2, y + 18, 26, 7);
    ctx.fillStyle = "#ff8fab";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(wx + 3 + i * 6, y + 17, 3.4, 0, 6.29); ctx.fill();
    }
  }
  // Hanging lantern by the door, lit from dusk.
  const sway = Math.sin(t * 1.7 + x) * 2.4;
  ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x + 26, y + h / 2 - 52);
  ctx.lineTo(x + 26 + sway, y + h / 2 - 38); ctx.stroke();
  ctx.fillStyle = daylight() < 0.65 ? "#ffe3a3" : "#e8c98a";
  ctx.beginPath(); ctx.ellipse(x + 26 + sway, y + h / 2 - 31, 6, 8, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#ff8fab";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(x - 22 + i * 11, y + h / 2 + 5, 4, 0, 6.29); ctx.fill();
  }
}

function drawTree(ctx, tree, t) {
  if (!inView(tree.x, tree.y, 240)) return;
  const sway = Math.sin(t * 0.9 + tree.sway) * 2.4;
  longShadow(ctx, tree.x, tree.y + 10, 34 * tree.s, 105 * tree.s);
  groundShadow(ctx, tree.x, tree.y + 8, 30 * tree.s, 9 * tree.s);
  ctx.fillStyle = "#6e4226";
  ctx.beginPath();
  ctx.moveTo(tree.x - 7 * tree.s, tree.y + 8);
  ctx.lineTo(tree.x - 4 * tree.s, tree.y - 26 * tree.s);
  ctx.lineTo(tree.x + 4 * tree.s, tree.y - 26 * tree.s);
  ctx.lineTo(tree.x + 7 * tree.s, tree.y + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,220,170,.35)";
  ctx.fillRect(tree.x - 5 * tree.s, tree.y - 24 * tree.s, 3 * tree.s, 30 * tree.s);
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
      ctx.fillStyle = "rgba(16,44,26,.32)";
      ctx.beginPath();
      ctx.moveTo(cx + sway * i * 0.5, baseY - 52 * tree.s);
      ctx.lineTo(cx + wHalf, baseY);
      ctx.lineTo(cx, baseY);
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
    ctx.fillStyle = "rgba(20,60,30,.22)";
    ctx.beginPath();
    ctx.ellipse(cx + 6 * tree.s, topY + 30 * tree.s, 42 * tree.s, 17 * tree.s, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.2)";
    ctx.beginPath(); ctx.arc(cx - 14 * tree.s, topY - 30 * tree.s, 17 * tree.s, 0, 6.29); ctx.fill();
    if (tree.kind === "round") {
      ctx.fillStyle = "#e05555";
      for (const [fx, fy] of [[-24, -22], [8, -38], [26, -10], [-6, -8], [18, -28]]) {
        ctx.beginPath();
        ctx.arc(cx + fx * tree.s, topY + fy * tree.s + 26 * tree.s, 3.6 * tree.s, 0, 6.29);
        ctx.fill();
      }
    }
  }
}

function drawCrystalCluster(ctx, x, y, s, t) {
  longShadow(ctx, x, y + 6, 40 * s, 90 * s);
  const pulse = 0.75 + Math.sin(t * 2.1 + x) * 0.25;
  const halo = ctx.createRadialGradient(x, y - 40 * s, 4, x, y - 40 * s, 95 * s);
  halo.addColorStop(0, `rgba(255,209,102,${0.42 * pulse})`);
  halo.addColorStop(1, "rgba(255,209,102,0)");
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y - 40 * s, 95 * s, 0, 6.29); ctx.fill();
  for (const [dx, hgt, wHalf, lean] of [[0, 118, 21, 0], [-34, 76, 15, -0.32], [36, 88, 16, 0.3], [-58, 44, 11, -0.55], [60, 52, 12, 0.5]]) {
    ctx.save(); ctx.translate(x + dx * s, y); ctx.rotate(lean); ctx.scale(s, s);
    ctx.fillStyle = "#e8a83e";
    ctx.beginPath();
    ctx.moveTo(0, -hgt); ctx.lineTo(wHalf, -hgt * 0.34); ctx.lineTo(wHalf * 0.62, 0);
    ctx.lineTo(-wHalf * 0.62, 0); ctx.lineTo(-wHalf, -hgt * 0.34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(0, -hgt); ctx.lineTo(wHalf * 0.45, -hgt * 0.34);
    ctx.lineTo(wHalf * 0.28, 0); ctx.lineTo(-wHalf * 0.4, 0); ctx.lineTo(-wHalf, -hgt * 0.34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,248,220,.9)";
    ctx.beginPath();
    ctx.moveTo(0, -hgt); ctx.lineTo(wHalf * 0.2, -hgt * 0.55); ctx.lineTo(-wHalf * 0.3, -hgt * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawRuins(ctx, t) {
  // The great arch of Ondrel: two storeys of broken sandstone with a
  // sun-crystal keystone, readable from the lake road.
  const gx = 2720, gy = 392;
  longShadow(ctx, gx, gy, 300, 230);
  blob(ctx, gx, gy + 14, 210, 52, "rgba(150,118,74,.35)");
  for (const side of [-1, 1]) {
    const px = gx + side * 118;
    ctx.fillStyle = "#bfa87e";
    ctx.fillRect(px - 30, gy - 218, 60, 218);
    ctx.fillStyle = "#d3bc92";
    ctx.fillRect(px - 30, gy - 218, 26, 218);
    ctx.fillStyle = "#a8906a";
    ctx.fillRect(px - 38, gy - 238, 76, 24);
    ctx.fillRect(px - 38, gy - 26, 76, 26);
    ctx.strokeStyle = "rgba(90,70,40,.45)"; ctx.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px - 30, gy - 182 + i * 32); ctx.lineTo(px + 30, gy - 182 + i * 32);
      ctx.stroke();
    }
    // Carved sun disc on each pier.
    ctx.strokeStyle = "rgba(160,110,40,.8)"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(px, gy - 140, 17, 0, 6.29); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.29;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * 21, gy - 140 + Math.sin(a) * 21);
      ctx.lineTo(px + Math.cos(a) * 28, gy - 140 + Math.sin(a) * 28);
      ctx.stroke();
    }
  }
  // Arch ring, broken at the crown where the keystone crystal floats.
  ctx.strokeStyle = "#c9b18c"; ctx.lineWidth = 44; ctx.lineCap = "butt";
  ctx.beginPath(); ctx.arc(gx, gy - 218, 118, Math.PI, Math.PI * 1.78); ctx.stroke();
  ctx.beginPath(); ctx.arc(gx, gy - 218, 118, Math.PI * 1.94, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(90,70,40,.4)"; ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * 96, gy - 218 + Math.sin(a) * 96);
    ctx.lineTo(gx + Math.cos(a) * 140, gy - 218 + Math.sin(a) * 140);
    ctx.stroke();
  }
  drawCrystalCluster(ctx, gx, gy - 300, 0.62, t);
  // Obelisks flanking the approach.
  for (const [ox, oy, oh] of [[2506, 452, 168], [2934, 452, 142], [2560, 210, 118], [2886, 196, 132]]) {
    longShadow(ctx, ox, oy, 44, oh);
    ctx.fillStyle = "#c9b18c";
    ctx.beginPath();
    ctx.moveTo(ox - 20, oy); ctx.lineTo(ox - 13, oy - oh); ctx.lineTo(ox, oy - oh - 30);
    ctx.lineTo(ox + 13, oy - oh); ctx.lineTo(ox + 20, oy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(90,70,40,.35)";
    ctx.beginPath();
    ctx.moveTo(ox, oy - oh - 30); ctx.lineTo(ox + 13, oy - oh);
    ctx.lineTo(ox + 20, oy); ctx.lineTo(ox, oy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(ox, oy - oh + 34, 7, 0, 6.29); ctx.fill();
  }
  drawCrystalCluster(ctx, 2592, 512, 1.0, t);
  drawCrystalCluster(ctx, 2864, 528, 0.86, t);
  drawCrystalCluster(ctx, 2726, 566, 0.7, t);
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
  // A second, smaller boat with a striped sail, and the breakwater
  // rocks that keep the bay calm.
  ctx.save(); ctx.translate(2912, 2146 + Math.sin(t * 1.3 + 2) * 4);
  ctx.rotate(Math.sin(t * 0.9 + 1) * 0.05);
  ctx.fillStyle = "#7a4a2e";
  ctx.beginPath(); ctx.moveTo(-48, 0); ctx.lineTo(48, 0); ctx.lineTo(32, 20);
  ctx.lineTo(-32, 20); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -66); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i % 2 ? "#f3e5c8" : "#4a9ec8";
    ctx.beginPath();
    ctx.moveTo(3, -64 + i * 18); ctx.lineTo(3, -46 + i * 18);
    ctx.lineTo(38 - i * 7, -46 + i * 18); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 9; i++) {
    const rx = 2760 + i * 62, ry = 2248 - Math.sin(i * 0.8) * 26;
    ctx.fillStyle = i % 2 ? "#8d9cb2" : "#9aa7ba";
    ctx.beginPath(); ctx.ellipse(rx, ry, 34, 20, i * 0.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath(); ctx.ellipse(rx - 8, ry - 8, 16, 7, -0.3, 0, 6.29); ctx.fill();
  }
  // Dock crane lifting a crate, gulls wheeling over the masts.
  const cx2 = 2546, cy2 = 1976;
  longShadow(ctx, cx2, cy2 + 30, 90, 170);
  ctx.strokeStyle = "#6e4a2a"; ctx.lineWidth = 11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx2, cy2 + 30); ctx.lineTo(cx2, cy2 - 150); ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(cx2, cy2 - 146); ctx.lineTo(cx2 + 118, cy2 - 188); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx2, cy2 - 146); ctx.lineTo(cx2 - 54, cy2 + 28); ctx.stroke();
  const lift = Math.sin(t * 0.55) * 16;
  ctx.strokeStyle = "rgba(58,44,30,.85)"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(cx2 + 112, cy2 - 186);
  ctx.lineTo(cx2 + 112, cy2 - 96 + lift); ctx.stroke();
  ctx.fillStyle = "#b98d58";
  ctx.fillRect(cx2 + 92, cy2 - 96 + lift, 40, 40);
  ctx.strokeStyle = "#7a5a30"; ctx.lineWidth = 3;
  ctx.strokeRect(cx2 + 92, cy2 - 96 + lift, 40, 40);
  ctx.beginPath();
  ctx.moveTo(cx2 + 92, cy2 - 96 + lift); ctx.lineTo(cx2 + 132, cy2 - 56 + lift);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 2.6;
  for (let i = 0; i < 5; i++) {
    const ga = t * 0.32 + i * 1.26;
    const gx2 = 2820 + Math.cos(ga) * 150, gy2 = 1760 + Math.sin(ga) * 44;
    const flap = Math.sin(t * 8 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(gx2 - 12, gy2 - flap);
    ctx.quadraticCurveTo(gx2 - 4, gy2 + 3, gx2, gy2);
    ctx.quadraticCurveTo(gx2 + 4, gy2 + 3, gx2 + 12, gy2 - flap);
    ctx.stroke();
  }
  drawLighthouse(ctx, t);
}

function drawLighthouse(ctx, t) {
  const { x, y } = LIGHTHOUSE;
  groundShadow(ctx, x, y + 10, 46, 13);
  // Striped tower on its rocky point.
  blob(ctx, x, y + 16, 78, 34, "#8d9cb2");
  for (let i = 0; i < 5; i++) {
    const wHalf = 30 - i * 3.2, baseY = y + 8 - i * 34;
    ctx.fillStyle = i % 2 ? "#f7f1e2" : "#c94a3a";
    ctx.beginPath();
    ctx.moveTo(x - wHalf, baseY); ctx.lineTo(x - wHalf + 3.2, baseY - 34);
    ctx.lineTo(x + wHalf - 3.2, baseY - 34); ctx.lineTo(x + wHalf, baseY);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(70,40,30,.35)"; ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = "#26334d"; ctx.fillRect(x - 22, y - 198, 44, 16);
  const lampY = y - 208;
  const night = 1 - daylight();
  ctx.fillStyle = night > 0.4 ? "#ffe9a8" : "#b8c8d8";
  ctx.fillRect(x - 13, lampY - 12, 26, 24);
  ctx.fillStyle = "#26334d";
  ctx.beginPath(); ctx.moveTo(x - 23, lampY - 12); ctx.lineTo(x, lampY - 42);
  ctx.lineTo(x + 23, lampY - 12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#26334d"; ctx.lineWidth = 3;
  ctx.strokeRect(x - 13, lampY - 12, 26, 24);
  // Rotating beam after dusk: two soft wedges sweeping the bay.
  if (night > 0.25) {
    for (const flip of [0, Math.PI]) {
      const ang = t * 0.45 + flip;
      const grad = ctx.createRadialGradient(x, lampY, 10, x, lampY, 560);
      grad.addColorStop(0, `rgba(255,233,168,${0.55 * night})`);
      grad.addColorStop(1, "rgba(255,233,168,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(x, lampY);
      ctx.arc(x, lampY, 520, ang - 0.15, ang + 0.15);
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

// Sunpetal clock tower: stone shaft, real clock face (hands follow the
// in-game hour), bell arch, banner and spire. The village's exclamation
// mark, visible over every roof.
function drawClockTower(ctx, t) {
  const { x, y } = CLOCK_TOWER;
  if (!inView(x, y, 420)) return;
  longShadow(ctx, x, y + 8, 96, 210);
  groundShadow(ctx, x, y + 10, 62, 15);
  blob(ctx, x, y + 12, 84, 26, "rgba(150,118,74,.4)");
  // Shaft with a shaded side face.
  ctx.fillStyle = "#c9b18c";
  ctx.beginPath();
  ctx.moveTo(x - 34, y + 6); ctx.lineTo(x - 27, y - 168);
  ctx.lineTo(x + 27, y - 168); ctx.lineTo(x + 34, y + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(90,70,40,.3)";
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 168); ctx.lineTo(x + 27, y - 168);
  ctx.lineTo(x + 34, y + 6); ctx.lineTo(x + 10, y + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,70,40,.4)"; ctx.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) {
    const yy = y - 30 - i * 32, inset = i * 1.4;
    ctx.beginPath(); ctx.moveTo(x - 33 + inset, yy); ctx.lineTo(x + 33 - inset, yy); ctx.stroke();
  }
  // Arched door and slit windows glowing at dusk.
  ctx.fillStyle = "#6e4226";
  ctx.beginPath(); ctx.roundRect(x - 13, y - 44, 26, 50, [12, 12, 0, 0]); ctx.fill();
  const glow = 0.3 + (1 - daylight()) * 0.7;
  for (const wy of [y - 84, y - 122]) {
    ctx.fillStyle = `rgba(255,209,102,${glow})`;
    ctx.beginPath(); ctx.roundRect(x - 6, wy, 12, 22, [6, 6, 0, 0]); ctx.fill();
  }
  // Clock stage: cream face, gold rim, hands on the real vale hour.
  ctx.fillStyle = "#a8906a"; ctx.fillRect(x - 40, y - 196, 80, 30);
  ctx.fillStyle = "#fff6dd";
  ctx.beginPath(); ctx.arc(x, y - 181, 25, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#c9922e"; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.arc(x, y - 181, 25, 0, 6.29); ctx.stroke();
  const hr = hourOfDay();
  const hourAng = ((hr % 12) / 12) * 6.29 - Math.PI / 2;
  const minAng = ((hr % 1) * 6.29) - Math.PI / 2;
  ctx.strokeStyle = "#4a2f00"; ctx.lineCap = "round";
  ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(x, y - 181);
  ctx.lineTo(x + Math.cos(hourAng) * 13, y - 181 + Math.sin(hourAng) * 13); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 181);
  ctx.lineTo(x + Math.cos(minAng) * 19, y - 181 + Math.sin(minAng) * 19); ctx.stroke();
  ctx.fillStyle = "#4a2f00";
  ctx.beginPath(); ctx.arc(x, y - 181, 3.4, 0, 6.29); ctx.fill();
  // Bell arch + spire + pennant.
  ctx.fillStyle = "#8a6a4a"; ctx.fillRect(x - 30, y - 232, 60, 38);
  ctx.fillStyle = "#3a2c1e";
  ctx.beginPath(); ctx.roundRect(x - 16, y - 230, 32, 34, [15, 15, 0, 0]); ctx.fill();
  ctx.fillStyle = "#e8b84a";
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 204); ctx.quadraticCurveTo(x, y - 228, x + 11, y - 204);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#4a6cb5";
  ctx.beginPath();
  ctx.moveTo(x - 42, y - 232); ctx.lineTo(x, y - 292); ctx.lineTo(x + 42, y - 232);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.2)";
  ctx.beginPath();
  ctx.moveTo(x - 42, y - 232); ctx.lineTo(x, y - 292); ctx.lineTo(x, y - 232);
  ctx.closePath(); ctx.fill();
  const wave = Math.sin(t * 5) * 4;
  ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 292); ctx.lineTo(x, y - 318); ctx.stroke();
  ctx.fillStyle = "#d95f4e";
  ctx.beginPath();
  ctx.moveTo(x, y - 318); ctx.lineTo(x + 34, y - 310 + wave); ctx.lineTo(x, y - 300);
  ctx.closePath(); ctx.fill();
  // Festival banner down the shaft.
  ctx.fillStyle = "#7a5aa8";
  ctx.beginPath();
  ctx.moveTo(x - 34, y - 160); ctx.lineTo(x - 16, y - 160);
  ctx.lineTo(x - 16, y - 96); ctx.lineTo(x - 25, y - 108); ctx.lineTo(x - 34, y - 96);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166"; ctx.font = "900 15px Trebuchet MS"; ctx.textAlign = "center";
  ctx.fillText("✦", x - 25, y - 126);
}

// The east-fields windmill: tapered stone tower on a grassy mound,
// turning lattice sails, a cart track and sacks by the door.
function drawWindmill(ctx, t) {
  const { x, y } = WINDMILL;
  if (!inView(x, y, 460)) return;
  longShadow(ctx, x, y + 16, 130, 200);
  blob(ctx, x, y + 26, 150, 48, "#6fa84e");
  blob(ctx, x, y + 18, 118, 36, "#7db45a");
  groundShadow(ctx, x, y + 14, 72, 16);
  ctx.fillStyle = "#e8dcc0";
  ctx.beginPath();
  ctx.moveTo(x - 52, y + 12); ctx.lineTo(x - 34, y - 158);
  ctx.lineTo(x + 34, y - 158); ctx.lineTo(x + 52, y + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(150,118,74,.34)";
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 158); ctx.lineTo(x + 34, y - 158);
  ctx.lineTo(x + 52, y + 12); ctx.lineTo(x + 16, y + 12);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(150,118,74,.5)"; ctx.lineWidth = 2.6;
  for (let i = 0; i < 4; i++) {
    const yy = y - 28 - i * 36, half = 48 - i * 4.4;
    ctx.beginPath(); ctx.moveTo(x - half, yy); ctx.lineTo(x + half, yy); ctx.stroke();
  }
  // Cap, door, windows.
  ctx.fillStyle = "#b5524a";
  ctx.beginPath();
  ctx.moveTo(x - 46, y - 156); ctx.quadraticCurveTo(x, y - 216, x + 46, y - 156);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath();
  ctx.moveTo(x - 46, y - 156); ctx.quadraticCurveTo(x - 14, y - 200, x, y - 204);
  ctx.lineTo(x, y - 156); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6e4226";
  ctx.beginPath(); ctx.roundRect(x - 15, y - 46, 30, 58, [14, 14, 0, 0]); ctx.fill();
  const glow = 0.3 + (1 - daylight()) * 0.7;
  for (const [wx, wy] of [[x - 26, y - 118], [x + 12, y - 86]]) {
    ctx.fillStyle = `rgba(255,209,102,${glow})`;
    ctx.fillRect(wx, wy, 16, 20);
    ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 2.6; ctx.strokeRect(wx, wy, 16, 20);
  }
  // Sails: four lattice arms turning slowly, canvas on the lee side.
  const hubX = x, hubY = y - 168, ang = t * 0.42;
  for (let i = 0; i < 4; i++) {
    const a = ang + (i / 4) * 6.29;
    const tipX = hubX + Math.cos(a) * 104, tipY = hubY + Math.sin(a) * 104;
    const px = Math.cos(a + Math.PI / 2), py = Math.sin(a + Math.PI / 2);
    ctx.fillStyle = "rgba(255,248,231,.92)";
    ctx.beginPath();
    ctx.moveTo(hubX + Math.cos(a) * 18, hubY + Math.sin(a) * 18);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + px * 30, tipY + py * 30);
    ctx.lineTo(hubX + Math.cos(a) * 18 + px * 30, hubY + Math.sin(a) * 18 + py * 30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hubX, hubY); ctx.lineTo(tipX, tipY); ctx.stroke();
    ctx.lineWidth = 2.4;
    for (let k = 1; k <= 3; k++) {
      const fx = hubX + Math.cos(a) * 104 * (k / 4), fy = hubY + Math.sin(a) * 104 * (k / 4);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + px * 30, fy + py * 30); ctx.stroke();
    }
  }
  ctx.fillStyle = "#7a4a28";
  ctx.beginPath(); ctx.arc(hubX, hubY, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(hubX, hubY, 5, 0, 6.29); ctx.fill();
  // Grain sacks and a hand cart by the door.
  for (const [sx, sy] of [[x + 58, y + 4], [x + 82, y + 12], [x + 66, y - 12]]) {
    ctx.fillStyle = "#d8b45e";
    ctx.beginPath(); ctx.ellipse(sx, sy, 15, 18, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(122,84,44,.6)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(sx - 8, sy - 12); ctx.lineTo(sx + 8, sy - 12); ctx.stroke();
  }
}

// Whisperpine's elder tree: a trunk you could live in, roots like
// stairs, lanterns in the boughs and a swing over the herb hollow.
function drawElderTree(ctx, t) {
  const { x, y } = ELDER_TREE;
  if (!inView(x, y, 520)) return;
  longShadow(ctx, x, y + 22, 190, 240);
  groundShadow(ctx, x, y + 18, 110, 24);
  blob(ctx, x, y + 26, 170, 52, "rgba(46,110,52,.4)");
  // Roots.
  ctx.strokeStyle = "#5a3a22"; ctx.lineCap = "round";
  for (const [dx, dy, wdt] of [[-118, 34, 17], [-70, 48, 14], [76, 46, 14], [124, 30, 17], [-30, 56, 11], [34, 58, 11]]) {
    ctx.lineWidth = wdt;
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.24, y - 26);
    ctx.quadraticCurveTo(x + dx * 0.72, y + dy * 0.4, x + dx, y + dy);
    ctx.stroke();
  }
  // Trunk with a hollow door and spiral stair of bracket fungi.
  ctx.fillStyle = "#6e4226";
  ctx.beginPath();
  ctx.moveTo(x - 44, y + 24);
  ctx.quadraticCurveTo(x - 34, y - 120, x - 20, y - 196);
  ctx.lineTo(x + 22, y - 196);
  ctx.quadraticCurveTo(x + 36, y - 110, x + 46, y + 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,220,170,.28)";
  ctx.beginPath();
  ctx.moveTo(x - 38, y + 20);
  ctx.quadraticCurveTo(x - 30, y - 110, x - 18, y - 190);
  ctx.lineTo(x - 6, y - 190);
  ctx.quadraticCurveTo(x - 14, y - 100, x - 20, y + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2e2016";
  ctx.beginPath(); ctx.roundRect(x - 17, y - 58, 34, 80, [16, 16, 0, 0]); ctx.fill();
  const glow = 0.35 + (1 - daylight()) * 0.65;
  ctx.fillStyle = `rgba(255,209,102,${glow})`;
  ctx.beginPath(); ctx.roundRect(x - 11, y - 50, 22, 68, [10, 10, 0, 0]); ctx.fill();
  ctx.fillStyle = "#c98a5a";
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95, fx = x + Math.cos(a) * 40, fy = y - 30 - i * 24;
    ctx.beginPath(); ctx.ellipse(fx, fy, 13, 6, 0, 0, 6.29); ctx.fill();
  }
  // Boughs and the great canopy, layered dark to light.
  ctx.strokeStyle = "#5a3a22"; ctx.lineWidth = 17;
  for (const [dx, dy] of [[-150, -262], [-70, -300], [80, -302], [158, -258], [0, -322]]) {
    ctx.beginPath();
    ctx.moveTo(x, y - 188);
    ctx.quadraticCurveTo(x + dx * 0.5, y - 236, x + dx, y + dy + 40);
    ctx.stroke();
  }
  const sway = Math.sin(t * 0.7) * 3;
  const canopy = [
    [0, -322, 128, "#2e6b3e"], [-128, -282, 96, "#35784a"], [132, -280, 98, "#35784a"],
    [-62, -348, 92, "#3f8a55"], [70, -350, 94, "#3f8a55"], [0, -286, 104, "#4d9448"],
    [-30, -330, 66, "#5da855"], [44, -318, 58, "#74bd63"],
  ];
  for (const [dx, dy, r, c] of canopy) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x + dx + sway, y + dy, r, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,.14)";
  ctx.beginPath(); ctx.arc(x - 56 + sway, y - 362, 52, 0, 6.29); ctx.fill();
  // Hanging lanterns and a swing.
  for (const [lx, ly] of [[-150, -218], [-84, -196], [96, -200], [158, -214], [10, -182]]) {
    const ls = Math.sin(t * 1.6 + lx) * 4;
    ctx.strokeStyle = "rgba(58,44,30,.8)"; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x + lx, y + ly - 44);
    ctx.lineTo(x + lx + ls, y + ly); ctx.stroke();
    if (daylight() < 0.7) {
      const halo = ctx.createRadialGradient(x + lx + ls, y + ly + 8, 2, x + lx + ls, y + ly + 8, 46);
      halo.addColorStop(0, "rgba(255,214,140,.6)"); halo.addColorStop(1, "rgba(255,214,140,0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(x + lx + ls, y + ly + 8, 46, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = daylight() < 0.7 ? "#ffe3a3" : "#e8c98a";
    ctx.beginPath(); ctx.ellipse(x + lx + ls, y + ly + 8, 8, 11, 0, 0, 6.29); ctx.fill();
  }
  const swingA = Math.sin(t * 1.15) * 0.24;
  const sx = x + 128 + Math.sin(swingA) * 118, sy = y - 238 + Math.cos(swingA) * 118;
  ctx.strokeStyle = "#8a6a4a"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(x + 116, y - 238); ctx.lineTo(sx - 12, sy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 140, y - 238); ctx.lineTo(sx + 12, sy); ctx.stroke();
  ctx.fillStyle = "#9a6b40"; ctx.fillRect(sx - 20, sy, 40, 7);
}


function drawProps(ctx, t) {
  for (const rock of world.rocks) {
    if (!inView(rock.x, rock.y, 90)) continue;
    longShadow(ctx, rock.x, rock.y + 8, 30 * rock.s, 34 * rock.s);
    groundShadow(ctx, rock.x, rock.y + 6, 20 * rock.s, 6 * rock.s);
    ctx.save(); ctx.translate(rock.x, rock.y); ctx.rotate(rock.rot); ctx.scale(rock.s, rock.s);
    ctx.fillStyle = "#8d9cb2";
    ctx.beginPath();
    ctx.moveTo(-20, 8); ctx.lineTo(-13, -11); ctx.lineTo(2, -18);
    ctx.lineTo(18, -7); ctx.lineTo(21, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#b6c2d2";
    ctx.beginPath();
    ctx.moveTo(-13, -11); ctx.lineTo(2, -18); ctx.lineTo(6, -2); ctx.lineTo(-8, 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(70,84,104,.55)";
    ctx.beginPath();
    ctx.moveTo(2, -18); ctx.lineTo(18, -7); ctx.lineTo(21, 8); ctx.lineTo(6, 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(93,163,83,.8)";
    ctx.beginPath(); ctx.ellipse(-6, -13, 8, 4, -0.4, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  // Bushes and field hedges: the middle layer between ground and trees.
  for (const bush of [...world.bushes, ...world.hedges]) {
    if (!inView(bush.x, bush.y, 90)) continue;
    groundShadow(ctx, bush.x, bush.y + 8, 24 * bush.s, 7 * bush.s);
    const base = bush.c ?? "#3f7a3a";
    for (const [dx, dy, r, shade] of [[-15, 0, 17, 0], [14, 0, 16, 0], [0, -12, 20, 1], [-6, -5, 13, 2]]) {
      ctx.fillStyle = shade === 0 ? base : shade === 1 ? "#4d9448" : "#74bd63";
      ctx.beginPath();
      ctx.arc(bush.x + dx * bush.s, bush.y + dy * bush.s, r * bush.s, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = "#ff8fab";
    for (const [dx, dy] of [[-12, -14], [8, -20], [16, -6]]) {
      ctx.beginPath();
      ctx.arc(bush.x + dx * bush.s, bush.y + dy * bush.s, 3.2 * bush.s, 0, 6.29);
      ctx.fill();
    }
  }
  // Flower beds against the houses.
  for (const bed of world.flowerBeds) {
    if (!inView(bed.x, bed.y, 90)) continue;
    blob(ctx, bed.x, bed.y, 30 * bed.s, 13 * bed.s, "#5a4630");
    blob(ctx, bed.x, bed.y - 3, 26 * bed.s, 10 * bed.s, "#4d9448");
    for (let i = 0; i < 9; i++) {
      const fx = bed.x + Math.sin(i * 12.9 + bed.x) * 22 * bed.s;
      const fy = bed.y - 4 + Math.cos(i * 7.7 + bed.y) * 7 * bed.s;
      ctx.fillStyle = ["#ff8fab", "#ffd166", "#ffffff", "#c39bff"][i % 4];
      ctx.beginPath(); ctx.arc(fx, fy, 4 * bed.s, 0, 6.29); ctx.fill();
    }
  }
  // Hay bales resting in the fields.
  for (const bale of world.hayBales) {
    if (!inView(bale.x, bale.y, 90)) continue;
    longShadow(ctx, bale.x, bale.y + 14, 44 * bale.s, 40 * bale.s);
    groundShadow(ctx, bale.x, bale.y + 13, 26 * bale.s, 8 * bale.s);
    ctx.fillStyle = "#e0bc62";
    ctx.beginPath(); ctx.arc(bale.x, bale.y, 21 * bale.s, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#b3923a"; ctx.lineWidth = 2.6;
    for (const r of [15, 9, 4]) {
      ctx.beginPath(); ctx.arc(bale.x, bale.y, r * bale.s, 0, 6.29); ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,244,200,.55)";
    ctx.beginPath(); ctx.arc(bale.x - 7 * bale.s, bale.y - 8 * bale.s, 7 * bale.s, 0, 6.29); ctx.fill();
  }
  // Crates and barrels where people work.
  for (const crate of world.crates) {
    if (!inView(crate.x, crate.y, 90)) continue;
    groundShadow(ctx, crate.x, crate.y + 16, 22, 7);
    if (crate.barrel) {
      ctx.fillStyle = "#9a6b40";
      ctx.beginPath(); ctx.ellipse(crate.x, crate.y, 16, 19, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#b98d58";
      ctx.beginPath(); ctx.ellipse(crate.x, crate.y - 17, 15, 6, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#5a4630"; ctx.lineWidth = 3;
      for (const yy of [-8, 6]) {
        ctx.beginPath(); ctx.ellipse(crate.x, crate.y + yy, 16, 6, 0, 0.15, Math.PI - 0.15); ctx.stroke();
      }
    } else {
      ctx.save(); ctx.translate(crate.x, crate.y); ctx.rotate(crate.rot);
      ctx.fillStyle = "#b98d58"; ctx.fillRect(-18, -18, 36, 36);
      ctx.fillStyle = "rgba(90,64,32,.35)"; ctx.fillRect(4, -18, 14, 36);
      ctx.strokeStyle = "#7a5a30"; ctx.lineWidth = 3; ctx.strokeRect(-18, -18, 36, 36);
      ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(18, 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(18, -18); ctx.lineTo(-18, 18); ctx.stroke();
      ctx.restore();
    }
  }
  // Festival banner poles along the roads, flags snapping in the breeze.
  for (const banner of world.banners) {
    if (!inView(banner.x, banner.y, 130)) continue;
    longShadow(ctx, banner.x, banner.y + 4, 16, 96);
    ctx.strokeStyle = "#6e4a2a"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(banner.x, banner.y + 4);
    ctx.lineTo(banner.x, banner.y - 92); ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(banner.x, banner.y - 96, 5, 0, 6.29); ctx.fill();
    const wave = Math.sin(t * 6 + banner.phase) * 5;
    const breeze = G.weather === "Breezy" ? 1.7 : 1;
    ctx.fillStyle = banner.c;
    ctx.beginPath();
    ctx.moveTo(banner.x, banner.y - 92);
    ctx.quadraticCurveTo(banner.x + 26 * breeze, banner.y - 90 + wave,
      banner.x + 48 * breeze, banner.y - 80 + wave * 1.6);
    ctx.quadraticCurveTo(banner.x + 26 * breeze, banner.y - 72 + wave,
      banner.x, banner.y - 62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,248,231,.9)";
    ctx.beginPath(); ctx.arc(banner.x + 14, banner.y - 78 + wave * 0.5, 5, 0, 6.29); ctx.fill();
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

// Ground pass: terrain and water. main.js then paints the horizon
// skyline over the far edge of the ground, and the scenery pass on top
// of that, so tall roofs and canopies overlap the distant ridges the
// way foreground should.
export function drawGround(ctx, t) {
  drawTerrain(ctx);
  drawWater(ctx, t);
}

export function drawScenery(ctx, t) {
  drawRuins(ctx, t);
  drawShrine(ctx, t);
  drawHarbor(ctx, t);
  drawElderTree(ctx, t);
  drawWindmill(ctx, t);
  for (const house of world.houses) drawHouse(ctx, house, t);
  drawClockTower(ctx, t);
  drawMarketStall(ctx, t);
  drawProps(ctx, t);
  drawPickups(ctx, t);
  for (const tree of world.trees) drawTree(ctx, tree, t);
}

export function drawWorld(ctx, t) {
  drawGround(ctx, t);
  drawScenery(ctx, t);
}

// ---------------------------------------------------------------------
// The horizon: a parallax skyline painted between the ground and the
// scenery, so every frame has distance in it — sky, sun, drifting
// clouds, snow peaks, a mid ridge carrying silhouettes of the vale's
// real landmarks in their true direction from Wren, and a near pine
// treeline dissolving into mist where it meets the playable ground.
// Layers scroll at different rates as the camera moves.
// ---------------------------------------------------------------------
export function drawHorizon(ctx, t) {
  const light = daylight();
  const h = hourOfDay();
  const dusk = clamp(1 - Math.abs(h - 18.6) / 2.1, 0, 1);
  const dawn = clamp(1 - Math.abs(h - 6.8) / 2.1, 0, 1);
  const warm = Math.max(dusk, dawn);
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 138);
  sky.addColorStop(0, "#54aede");
  sky.addColorStop(0.62, "#a8dcf2");
  sky.addColorStop(1, "#eaf7ee");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, 138);
  if (warm > 0.02) {
    const g = ctx.createLinearGradient(0, 0, 0, 138);
    g.addColorStop(0, `rgba(90,90,170,${0.55 * warm})`);
    g.addColorStop(0.7, `rgba(255,150,90,${0.5 * warm})`);
    g.addColorStop(1, `rgba(255,190,110,${0.65 * warm})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, 138);
  }
  if (light < 0.92) {
    ctx.fillStyle = `rgba(13,20,48,${(1 - light) * 0.72})`;
    ctx.fillRect(0, 0, VIEW_W, 138);
  }
  // Sun travelling the skyline (moon takes the night shift).
  const sunP = clamp((h - 6) / 12, 0, 1);
  if (light > 0.04) {
    const sx = 110 + sunP * (VIEW_W - 220);
    const sy = 96 - Math.sin(sunP * Math.PI) * 66;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 120);
    halo.addColorStop(0, `rgba(255,230,160,${0.75 * light})`);
    halo.addColorStop(1, "rgba(255,230,160,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(sx, sy, 120, 0, 6.29); ctx.fill();
    ctx.fillStyle = warm > 0.4 ? "#ffb37a" : "#fff3c4";
    ctx.beginPath(); ctx.arc(sx, sy, 21, 0, 6.29); ctx.fill();
  } else {
    const mx = VIEW_W - 210, my = 44;
    const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 80);
    halo.addColorStop(0, "rgba(230,240,255,.5)");
    halo.addColorStop(1, "rgba(230,240,255,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(mx, my, 80, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#f2f6ff";
    ctx.beginPath(); ctx.arc(mx, my, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = "rgba(24,34,66,.9)";
    ctx.beginPath(); ctx.arc(mx + 8, my - 4, 14, 0, 6.29); ctx.fill();
  }
  // Drifting clouds, slowest layer of all.
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 331 + t * (5 + i * 1.7) - G.cam.x * 0.06) % 1520 + 1520) % 1520 - 120;
    const cy = 16 + (i * 29) % 52;
    const s = 0.75 + (i % 3) * 0.34;
    ctx.fillStyle = `rgba(255,255,255,${0.34 + light * 0.48})`;
    for (const [dx, dy, r] of [[0, 0, 34], [-30, 6, 24], [30, 5, 26], [6, -12, 24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, r * s, r * 0.52 * s, 0, 0, 6.29);
      ctx.fill();
    }
  }
  // Far snow peaks.
  const peakOff = -((G.cam.x * 0.12) % 360);
  const peakH = [122, 88, 138, 98, 126, 92];
  ctx.fillStyle = `rgba(92,132,184,${0.68 + light * 0.32})`;
  ctx.beginPath();
  ctx.moveTo(-40, 124);
  for (let i = -1; i < 6; i++) {
    const bx = peakOff + i * 360;
    const ph = peakH[((i % peakH.length) + peakH.length) % peakH.length];
    ctx.lineTo(bx + 90, 124 - ph * 0.55);
    ctx.lineTo(bx + 180, 124 - ph);
    ctx.lineTo(bx + 270, 124 - ph * 0.5);
    ctx.lineTo(bx + 360, 124);
  }
  ctx.lineTo(VIEW_W + 40, 138); ctx.lineTo(-40, 138);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.5 + light * 0.5})`;
  for (let i = -1; i < 6; i++) {
    const bx = peakOff + i * 360;
    const ph = peakH[((i % peakH.length) + peakH.length) % peakH.length];
    const ax = bx + 180, ay = 124 - ph;
    ctx.beginPath();
    ctx.moveTo(ax - 24, ay + 26); ctx.lineTo(ax, ay); ctx.lineTo(ax + 24, ay + 26);
    ctx.lineTo(ax + 9, ay + 18); ctx.lineTo(ax, ay + 27); ctx.lineTo(ax - 10, ay + 17);
    ctx.closePath(); ctx.fill();
  }
  // Mid ridge: rolling hills.
  const midOff = G.cam.x * 0.26;
  ctx.fillStyle = `rgba(58,118,98,${0.82 + light * 0.18})`;
  ctx.beginPath();
  ctx.moveTo(-20, 138);
  for (let x = -20; x <= VIEW_W + 20; x += 32) {
    const y = 108 - Math.sin((x + midOff) * 0.006) * 17 - Math.sin((x + midOff) * 0.017) * 7;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W + 20, 138);
  ctx.closePath(); ctx.fill();
  // Landmark silhouettes on the ridge, placed by true direction and
  // distance from Wren: what you see on the skyline is where to ride.
  for (const l of LANDMARKS) {
    const sx = VIEW_W / 2 + (l.x - player.x) * 0.2;
    if (sx < -90 || sx > VIEW_W + 90) continue;
    const distPx = Math.hypot(l.x - player.x, l.y - player.y);
    const fade = clamp(1.15 - distPx / 2600, 0.34, 0.92);
    const base = 116 + clamp((l.y - player.y) * 0.012, -7, 9);
    ctx.fillStyle = `rgba(38,74,88,${fade})`;
    ctx.strokeStyle = `rgba(38,74,88,${fade})`;
    if (l.id === "peak") {
      ctx.beginPath();
      ctx.moveTo(sx - 56, base); ctx.lineTo(sx, base - 76); ctx.lineTo(sx + 56, base);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${fade})`;
      ctx.beginPath();
      ctx.moveTo(sx - 15, base - 56); ctx.lineTo(sx, base - 76); ctx.lineTo(sx + 15, base - 56);
      ctx.lineTo(sx + 5, base - 62); ctx.lineTo(sx, base - 54); ctx.lineTo(sx - 6, base - 63);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,209,102,${0.55 + Math.sin(t * 2.4) * 0.35})`;
      ctx.beginPath(); ctx.arc(sx, base - 82, 4.4, 0, 6.29); ctx.fill();
    } else if (l.id === "forest") {
      ctx.fillRect(sx - 4, base - 34, 8, 34);
      for (const [dx, dy, r] of [[0, -58, 30], [-26, -42, 21], [26, -42, 21]]) {
        ctx.beginPath(); ctx.arc(sx + dx, base + dy, r, 0, 6.29); ctx.fill();
      }
    } else if (l.id === "village") {
      for (const [dx, wdt, hgt] of [[-52, 34, 24], [30, 38, 28], [-14, 30, 20]]) {
        ctx.fillRect(sx + dx, base - hgt, wdt, hgt);
        ctx.beginPath();
        ctx.moveTo(sx + dx - 4, base - hgt);
        ctx.lineTo(sx + dx + wdt / 2, base - hgt - 15);
        ctx.lineTo(sx + dx + wdt + 4, base - hgt);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillRect(sx - 7, base - 66, 14, 66);
      ctx.beginPath();
      ctx.moveTo(sx - 12, base - 66); ctx.lineTo(sx, base - 88); ctx.lineTo(sx + 12, base - 66);
      ctx.closePath(); ctx.fill();
      // Windmill turning beside the village silhouette.
      const wx = sx + 84, wy = base - 44;
      ctx.beginPath();
      ctx.moveTo(wx - 13, base); ctx.lineTo(wx - 8, wy); ctx.lineTo(wx + 8, wy);
      ctx.lineTo(wx + 13, base); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 3.4; ctx.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const a = t * 0.42 + (i / 4) * 6.29;
        ctx.beginPath(); ctx.moveTo(wx, wy - 4);
        ctx.lineTo(wx + Math.cos(a) * 27, wy - 4 + Math.sin(a) * 27);
        ctx.stroke();
      }
    } else if (l.id === "ruins") {
      ctx.fillRect(sx - 34, base - 48, 11, 48);
      ctx.fillRect(sx + 23, base - 48, 11, 48);
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(sx, base - 48, 28, Math.PI, Math.PI * 1.72); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, base - 48, 28, Math.PI * 1.9, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(255,209,102,${0.5 + Math.sin(t * 2.1) * 0.3})`;
      ctx.beginPath(); ctx.arc(sx, base - 84, 4, 0, 6.29); ctx.fill();
    } else if (l.id === "harbor") {
      ctx.beginPath();
      ctx.moveTo(sx - 11, base); ctx.lineTo(sx - 7, base - 62);
      ctx.lineTo(sx + 7, base - 62); ctx.lineTo(sx + 11, base);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(sx - 9, base - 72, 18, 11);
      if (light < 0.65) {
        const beamA = t * 0.45;
        const grad = ctx.createRadialGradient(sx, base - 67, 2, sx, base - 67, 190);
        grad.addColorStop(0, `rgba(255,233,168,${0.65 * (1 - light)})`);
        grad.addColorStop(1, "rgba(255,233,168,0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(sx, base - 67);
        ctx.arc(sx, base - 67, 190, beamA - 0.14, beamA + 0.14);
        ctx.closePath(); ctx.fill();
      }
    } else if (l.id === "lake") {
      ctx.fillStyle = `rgba(150,215,245,${0.5 * fade + 0.2})`;
      ctx.beginPath(); ctx.ellipse(sx, base - 4, 52, 9, 0, 0, 6.29); ctx.fill();
    }
  }
  // Near pine treeline, fastest layer, dissolving into mist.
  const nearOff = G.cam.x * 0.45;
  ctx.fillStyle = `rgba(28,80,52,${0.86 + light * 0.14})`;
  ctx.beginPath();
  ctx.moveTo(-20, 142);
  for (let x = -20; x <= VIEW_W + 20; x += 26) {
    const swayH = 30 + Math.sin((x + nearOff) * 0.05) * 9 + Math.sin((x + nearOff) * 0.013) * 8;
    ctx.lineTo(x + 13, 142 - swayH);
    ctx.lineTo(x + 26, 142 - swayH * 0.45);
  }
  ctx.lineTo(VIEW_W + 20, 142);
  ctx.closePath(); ctx.fill();
  // Mist where the distance meets the playable ground.
  const mist = ctx.createLinearGradient(0, 112, 0, 176);
  mist.addColorStop(0, `rgba(238,248,242,${0.34 * light + 0.1})`);
  mist.addColorStop(1, "rgba(238,248,242,0)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 112, VIEW_W, 64);
  // Sky birds.
  if (light > 0.35) {
    ctx.strokeStyle = "rgba(40,60,80,.75)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 271 + t * 26 - G.cam.x * 0.1) % 1400 + 1400) % 1400 - 60;
      const by = 30 + (i * 17) % 40 + Math.sin(t * 1.4 + i) * 4;
      const flap = Math.sin(t * 9 + i * 2.1) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by - flap);
      ctx.quadraticCurveTo(bx - 3, by + 2.4, bx, by);
      ctx.quadraticCurveTo(bx + 3, by + 2.4, bx + 9, by - flap);
      ctx.stroke();
    }
  }
}
