// render-actors.js — living things and light: Wren (on foot or riding
// Bramble), villagers with name tags, the adopting cat, slimes, chickens,
// deer, butterflies and birds; then atmosphere — dawn fog on the lake,
// drifting cloud shadows, rain, night tint with lantern pools, stars.

import { LAKE, VIEW_H, VIEW_W } from "./config.js";
import { questTarget, routePoints } from "./hud.js";
import { groundShadow } from "./render-world.js";
import { G, cat, daylight, horse, npcs, player, season, world } from "./state.js";
import { clamp, lerp } from "./utils.js";

function drawPerson(ctx, x, y, dir, walkPhase, moving, palette, scale = 1) {
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 3.4 : Math.sin(walkPhase * 0.4) * 0.8;
  const swing = moving ? Math.sin(walkPhase) * 9 : 0;
  groundShadow(ctx, x, y + 16 * scale, 17 * scale, 6 * scale);
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(scale, scale);
  // Legs and boots.
  ctx.strokeStyle = palette.pants; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(-4 + swing * 0.7, 17); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(4 - swing * 0.7, 17); ctx.stroke();
  // Coat / tunic with belt.
  ctx.fillStyle = palette.coat;
  ctx.beginPath(); ctx.roundRect(-11, -17, 22, 25, 8); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(-11, 1, 22, 4);
  // Arms swing opposite the legs.
  ctx.strokeStyle = palette.coat; ctx.lineWidth = 6.4;
  ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-14, 2 - swing * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -12); ctx.lineTo(14, 2 + swing * 0.8); ctx.stroke();
  ctx.fillStyle = palette.skin;
  ctx.beginPath(); ctx.arc(-14, 3 - swing * 0.8, 3.6, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(14, 3 + swing * 0.8, 3.6, 0, 6.29); ctx.fill();
  // Head, hair cap, simple friendly face turned toward travel direction.
  ctx.fillStyle = palette.skin;
  ctx.beginPath(); ctx.arc(0, -27, 11.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = palette.hair;
  ctx.beginPath(); ctx.arc(0, -30.5, 11.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-11.5, -31, 23, 4.5);
  const fx = clamp(Math.cos(dir), -1, 1) * 3.4, fy = clamp(Math.sin(dir), -1, 1) * 1.6;
  ctx.fillStyle = "#33241a";
  ctx.beginPath(); ctx.arc(-4 + fx, -26 + fy, 1.7, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(4 + fx, -26 + fy, 1.7, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#a85a4a"; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(fx, -21.5 + fy, 3.6, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = "rgba(255,150,150,.5)";
  ctx.beginPath(); ctx.arc(-7.5 + fx, -22 + fy, 2.8, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(7.5 + fx, -22 + fy, 2.8, 0, 6.29); ctx.fill();
  ctx.restore();
}

export function drawHorse(ctx, t) {
  const { x, y } = horse;
  const moving = player.riding ? player.moving : false;
  const phase = horse.walkPhase;
  const bob = moving ? Math.abs(Math.sin(phase)) * 3 : 0;
  const flip = Math.cos(horse.dir) < 0 ? -1 : 1;
  groundShadow(ctx, x, y + 22, 44, 11);
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(flip * 1.18, 1.18);
  // Legs trot in diagonal pairs.
  ctx.strokeStyle = "#7a4a2e"; ctx.lineWidth = 7.5; ctx.lineCap = "round";
  const legs = [[-26, 0], [-18, Math.PI], [24, Math.PI], [32, 0]];
  for (const [lx, off] of legs) {
    const step = moving ? Math.sin(phase + off) * 11 : 0;
    ctx.beginPath(); ctx.moveTo(lx, 8); ctx.lineTo(lx + step, 30); ctx.stroke();
  }
  // Body, chest and hindquarters.
  ctx.fillStyle = "#96603a";
  ctx.beginPath(); ctx.ellipse(0, -2, 44, 21, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(34, -8, 20, 17, -0.5, 0, 6.29); ctx.fill();
  // Neck and head; grazes when idle and unridden.
  const graze = !moving && !player.riding ? (Math.sin(t * 0.35 + horse.grazePhase) > 0.45 ? 1 : 0) : 0;
  const headY = lerp(-38, 12, graze), headX = lerp(58, 66, graze);
  ctx.strokeStyle = "#96603a"; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(36, -12); ctx.lineTo(headX - 8, headY + 8); ctx.stroke();
  ctx.fillStyle = "#a56c42";
  ctx.beginPath(); ctx.ellipse(headX, headY, 17, 10, 0.55, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#7a4a2e";
  ctx.beginPath(); ctx.ellipse(headX + 13, headY + 8, 7.5, 5.5, 0.55, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#33241a";
  ctx.beginPath(); ctx.arc(headX + 2, headY - 4, 2.6, 0, 6.29); ctx.fill();
  // Ears and flowing mane.
  ctx.fillStyle = "#7a4a2e";
  ctx.beginPath(); ctx.moveTo(headX - 12, headY - 8); ctx.lineTo(headX - 8, headY - 22);
  ctx.lineTo(headX - 2, headY - 9); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5a3420"; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(headX - 10, headY - 12);
  ctx.quadraticCurveTo(34, -34 + graze * 30, 24, -16 + graze * 22); ctx.stroke();
  // Tail swishes at flies.
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-42, -12);
  ctx.quadraticCurveTo(-56, 4, -50 + Math.sin(t * 2.6) * 7, 26); ctx.stroke();
  // Saddle and blanket.
  ctx.fillStyle = "#c84a5a"; ctx.fillRect(-17, -20, 36, 15);
  ctx.fillStyle = "#7a4a28";
  ctx.beginPath(); ctx.roundRect(-13, -27, 28, 11, 5); ctx.fill();
  ctx.restore();
  if (!player.riding) {
    ctx.fillStyle = "rgba(24,32,48,.72)";
    ctx.beginPath(); ctx.roundRect(x - 42, y - 84, 84, 22, 11); ctx.fill();
    ctx.fillStyle = "#ffe3a3"; ctx.font = "800 12.5px Trebuchet MS"; ctx.textAlign = "center";
    ctx.fillText("🐴 Bramble", x, y - 69);
  }
}

export function drawPlayer(ctx, t) {
  if (player.riding) {
    drawHorse(ctx, t);
    // Wren sits the saddle, scarf streaming when galloping.
    drawPerson(ctx, player.x, player.y - 40, player.dir, player.walkPhase, false,
      { coat: "#2e8f86", pants: "#4a3a5c", skin: "#f2c49b", hair: "#4a2f22" }, 1.08);
    return;
  }
  if (player.hurt > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.55;
  drawPerson(ctx, player.x, player.y, player.dir, player.walkPhase, player.moving,
    { coat: "#2e8f86", pants: "#4a3a5c", skin: "#f2c49b", hair: "#4a2f22" }, 1.12);
  ctx.globalAlpha = 1;
  // Golden scarf trailing behind.
  const back = player.dir + Math.PI;
  ctx.strokeStyle = "#f5b84a"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(back) * 6, player.y - 22);
  ctx.quadraticCurveTo(
    player.x + Math.cos(back) * 22, player.y - 18 + Math.sin(t * 6) * 3,
    player.x + Math.cos(back) * 34, player.y - 12 + Math.sin(t * 6 + 1) * 5);
  ctx.stroke();
  // Swing arc with a wooden practice sword.
  if (player.swing > 0) {
    const p = 1 - player.swing / 0.32;
    const ang = player.dir - 1.25 + p * 2.5;
    ctx.strokeStyle = "rgba(255,240,200,.75)"; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(player.x, player.y - 12, 52, ang - 0.5, ang + 0.12); ctx.stroke();
    ctx.strokeStyle = "#c99e62"; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(ang) * 16, player.y - 12 + Math.sin(ang) * 16);
    ctx.lineTo(player.x + Math.cos(ang) * 58, player.y - 12 + Math.sin(ang) * 58);
    ctx.stroke();
  }
  // Fishing rod and line while the minigame runs.
  if (G.fishing) {
    const tipX = player.x + Math.cos(player.dir) * 66;
    const tipY = player.y - 34 + Math.sin(player.dir) * 30;
    ctx.strokeStyle = "#7a4a28"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(player.x, player.y - 18);
    ctx.quadraticCurveTo(player.x + Math.cos(player.dir) * 40, player.y - 52, tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + Math.cos(player.dir) * 26, tipY + 44); ctx.stroke();
    ctx.fillStyle = "#e05555";
    ctx.beginPath(); ctx.arc(tipX + Math.cos(player.dir) * 26, tipY + 46, 4.5, 0, 6.29); ctx.fill();
  }
}

export function drawNpcs(ctx) {
  for (const npc of npcs) {
    drawPerson(ctx, npc.x, npc.y, npc.dir, npc.walkPhase, npc.moving,
      { coat: npc.def.color, pants: "#4a4038", skin: "#eec39e", hair: "#3a2a20" }, 0.98);
    // Name tag; a gold ! marks the current quest giver.
    const isQuestGiver = (G.stage === 0 || G.stage === 5) && npc.name === "Elder Mira";
    ctx.font = "800 12.5px Trebuchet MS"; ctx.textAlign = "center";
    const label = isQuestGiver ? `! ${npc.name}` : npc.name;
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = isQuestGiver ? "rgba(120,80,10,.85)" : "rgba(24,32,48,.68)";
    ctx.beginPath(); ctx.roundRect(npc.x - w / 2, npc.y - 66, w, 21, 10); ctx.fill();
    ctx.fillStyle = isQuestGiver ? "#ffe9a8" : "#f3ead2";
    ctx.fillText(label, npc.x, npc.y - 51);
  }
}

export function drawCat(ctx, t) {
  const bob = Math.abs(Math.sin(cat.phase)) * 2.4;
  groundShadow(ctx, cat.x, cat.y + 8, 15, 5);
  ctx.save(); ctx.translate(cat.x, cat.y - bob);
  ctx.scale(Math.cos(cat.dir) < 0 ? -1 : 1, 1);
  ctx.fillStyle = "#e8934a";
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(14, -7, 8.5, 0, 6.29); ctx.fill();
  for (const ex of [8, 18]) {
    ctx.beginPath(); ctx.moveTo(ex - 3.4, -13); ctx.lineTo(ex, -21);
    ctx.lineTo(ex + 3.6, -13); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = "#c8742e"; ctx.lineWidth = 3;
  for (const sx of [-8, -2, 4]) {
    ctx.beginPath(); ctx.moveTo(sx, -9); ctx.lineTo(sx, 2); ctx.stroke();
  }
  ctx.strokeStyle = "#e8934a"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-15, -2);
  ctx.quadraticCurveTo(-26, -12, -22 + Math.sin(t * 3.2) * 4, -24); ctx.stroke();
  ctx.fillStyle = "#33241a";
  ctx.beginPath(); ctx.arc(17, -8, 1.6, 0, 6.29); ctx.fill();
  ctx.restore();
  if (cat.adopted) {
    ctx.font = "12px Trebuchet MS"; ctx.textAlign = "center";
    ctx.fillText("🧡", cat.x, cat.y - 30 + Math.sin(t * 2.4) * 2);
  }
}

export function drawCreatures(ctx, t) {
  for (const slime of world.slimes) {
    if (!slime.alive) continue;
    const squash = 1 + Math.sin(t * 6 + slime.phase) * 0.14;
    const hopY = Math.abs(Math.sin(t * 3.4 + slime.phase)) * 9;
    groundShadow(ctx, slime.x, slime.y + 12, 24, 7);
    ctx.fillStyle = "rgba(110,220,130,.88)";
    ctx.beginPath();
    ctx.ellipse(slime.x, slime.y - hopY, 29 / squash, 22 * squash, 0, Math.PI, 0);
    ctx.lineTo(slime.x + 29 / squash, slime.y + 12 - hopY);
    ctx.lineTo(slime.x - 29 / squash, slime.y + 12 - hopY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(46,140,80,.45)";
    ctx.beginPath();
    ctx.ellipse(slime.x + 8, slime.y + 4 - hopY, 17 / squash, 9 * squash, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath(); ctx.ellipse(slime.x - 9, slime.y - 12 - hopY, 8, 5, -0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#1e4630";
    ctx.beginPath(); ctx.arc(slime.x - 8, slime.y - 4 - hopY, 3, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(slime.x + 8, slime.y - 4 - hopY, 3, 0, 6.29); ctx.fill();
    if (slime.hp < 3) {
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(slime.x - 18, slime.y - 34 - hopY, 36, 6);
      ctx.fillStyle = "#8be89a"; ctx.fillRect(slime.x - 17, slime.y - 33 - hopY, 34 * slime.hp / 3, 4);
    }
  }
  for (const chicken of world.chickens) {
    const peck = Math.max(0, Math.sin(t * 5 + chicken.phase)) * 4;
    groundShadow(ctx, chicken.x, chicken.y + 7, 11, 4);
    ctx.fillStyle = "#fff8ee";
    ctx.beginPath(); ctx.ellipse(chicken.x, chicken.y - 6, 12, 9, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(chicken.x + 10, chicken.y - 13 + peck, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#e05555";
    ctx.beginPath(); ctx.arc(chicken.x + 10, chicken.y - 19 + peck, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#f5a84a";
    ctx.beginPath(); ctx.moveTo(chicken.x + 15, chicken.y - 13 + peck);
    ctx.lineTo(chicken.x + 21, chicken.y - 11 + peck);
    ctx.lineTo(chicken.x + 15, chicken.y - 9 + peck); ctx.closePath(); ctx.fill();
  }
  for (const deer of world.deer) {
    const flip = Math.cos(deer.dir) < 0 ? -1 : 1;
    groundShadow(ctx, deer.x, deer.y + 16, 30, 8);
    ctx.save(); ctx.translate(deer.x, deer.y); ctx.scale(flip, 1);
    ctx.strokeStyle = "#a5714a"; ctx.lineWidth = 5.5; ctx.lineCap = "round";
    const gait = deer.flee > 0 ? Math.sin(t * 16 + deer.phase) * 9 : 0;
    for (const [lx, off] of [[-16, 0], [-10, 3], [14, 3], [20, 0]]) {
      ctx.beginPath(); ctx.moveTo(lx, 4);
      ctx.lineTo(lx + Math.sin(t * 16 + deer.phase + off) * (deer.flee > 0 ? 9 : 0), 22);
      ctx.stroke();
    }
    void gait;
    ctx.fillStyle = "#b57f52";
    ctx.beginPath(); ctx.ellipse(0, -4, 30, 15, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#e8d8c0";
    for (const [sx, sy] of [[-12, -8], [0, -12], [10, -6], [-4, -2]]) {
      ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = "#b57f52"; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(24, -10); ctx.lineTo(38, -30); ctx.stroke();
    ctx.fillStyle = "#c08a5c";
    ctx.beginPath(); ctx.ellipse(43, -33, 11, 7.5, 0.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#8a6a4a"; ctx.lineWidth = 3.4;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(38, -40);
      ctx.quadraticCurveTo(34 + s * 6, -56, 30 + s * 12, -62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(35 + s * 4, -50);
      ctx.lineTo(28 + s * 12, -54); ctx.stroke();
    }
    ctx.fillStyle = "#33241a";
    ctx.beginPath(); ctx.arc(46, -35, 2.2, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  for (const b of world.butterflies) {
    if (daylight() < 0.25) continue;
    const flap = Math.abs(Math.sin(t * 13 + b.phase));
    const bx = b.x + Math.sin(t * 0.9 + b.phase) * 34;
    const by = b.y + Math.cos(t * 1.3 + b.phase) * 22 - 26;
    ctx.fillStyle = b.c;
    ctx.beginPath(); ctx.ellipse(bx - 6 * flap, by, 7 * flap + 1.5, 5, -0.5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + 6 * flap, by, 7 * flap + 1.5, 5, 0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#4a3a28";
    ctx.beginPath(); ctx.ellipse(bx, by, 2, 5.5, 0, 0, 6.29); ctx.fill();
  }
}

// Golden route ribbon in the world + a light pillar on the objective, so
// the route reads at a glance — in play and in screenshots — as one clear
// glowing path from Wren to the objective, not a scatter of faint motes.
export function drawRouteGuide(ctx, t) {
  const route = routePoints();
  const target = questTarget();
  if (!route || !target) return;
  const [ax, ay] = route[0], [mx, my] = route[1], [bx, by] = route[2];
  const pointAt = (p) => [
    (1 - p) * (1 - p) * ax + 2 * (1 - p) * p * mx + p * p * bx,
    (1 - p) * (1 - p) * ay + 2 * (1 - p) * p * my + p * p * by,
  ];
  // Ribbon: dark outline pass, then a bright golden core with a soft glow.
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [width, style] of [
    [13, "rgba(122,74,0,.5)"],
    [8, "rgba(255,176,66,.85)"],
    [4, "rgba(255,226,140,.95)"],
  ]) {
    ctx.strokeStyle = style; ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const [x, y] = pointAt(i / 48);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Direction chevrons marching along the ribbon toward the objective.
  for (let i = 0; i < 14; i++) {
    const p = ((i / 14) + (t * 0.045) % (1 / 14)) % 1;
    const [x, y] = pointAt(p);
    const [nx, ny] = pointAt(Math.min(1, p + 0.012));
    const ang = Math.atan2(ny - y, nx - x);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = "rgba(255,248,220,.95)";
    ctx.beginPath();
    ctx.moveTo(11, 0); ctx.lineTo(-7, -8); ctx.lineTo(-2.5, 0); ctx.lineTo(-7, 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Big pulsing motes hovering over the ribbon for sparkle and depth.
  for (let i = 0; i <= 26; i++) {
    const [x, y] = pointAt(i / 26);
    const pulse = 0.55 + Math.sin(t * 4 - i * 0.9) * 0.45;
    const r = 4.6 + pulse * 3.4;
    ctx.fillStyle = `rgba(255,209,102,${0.5 + pulse * 0.5})`;
    ctx.beginPath(); ctx.arc(x, y - 10 - pulse * 7, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "rgba(122,74,0,.8)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y - 10 - pulse * 7, r, 0, 6.29); ctx.stroke();
    ctx.fillStyle = "rgba(255,252,238,.95)";
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - 10 - pulse * 7 - r * 0.3, r * 0.32, 0, 6.29); ctx.fill();
  }
  // Objective beacon: wide light pillar, ground ring and a bold diamond.
  const beam = ctx.createLinearGradient(target.x, target.y - 300, target.x, target.y);
  beam.addColorStop(0, "rgba(255,209,102,0)");
  beam.addColorStop(1, "rgba(255,190,80,.62)");
  ctx.fillStyle = beam;
  ctx.fillRect(target.x - 22, target.y - 300, 44, 300);
  ctx.strokeStyle = "rgba(255,209,102,.9)"; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y, 52 + Math.sin(t * 3) * 7, 20 + Math.sin(t * 3) * 3, 0, 0, 6.29);
  ctx.stroke();
  ctx.font = "900 44px Trebuchet MS"; ctx.textAlign = "center";
  ctx.lineWidth = 7; ctx.strokeStyle = "rgba(122,74,0,.9)";
  const dy = target.y - 316 + Math.sin(t * 2.6) * 8;
  ctx.strokeText("◆", target.x, dy);
  ctx.fillStyle = "#ffd166"; ctx.fillText("◆", target.x, dy);
}

export function drawParticles(ctx) {
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of world.footprints) {
    ctx.fillStyle = `rgba(90,64,32,${0.3 * (1 - f.age / 6)})`;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 5, 3, f.rot, 0, 6.29); ctx.fill();
  }
  for (const s of world.smoke) {
    ctx.fillStyle = `rgba(240,244,248,${0.32 * (1 - s.age / s.life)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, 7 + s.age * 9, 0, 6.29); ctx.fill();
  }
  for (const leaf of world.leaves) {
    ctx.save(); ctx.translate(leaf.x, leaf.y); ctx.rotate(leaf.rot);
    ctx.fillStyle = leaf.color;
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

// Screen-space atmosphere, drawn after the camera transform is undone.
export function drawAtmosphere(ctx, t, dt) {
  const light = daylight();
  const h = (G.dayT * 24 + 6) % 24;
  // Drifting cloud shadows.
  for (const cloud of world.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > 3700) cloud.x = -400;
    const sx = cloud.x - G.cam.x, sy = cloud.y - G.cam.y;
    if (sx < -420 || sx > VIEW_W + 420 || sy < -260 || sy > VIEW_H + 260) continue;
    ctx.fillStyle = `rgba(40,60,50,${0.1 * light + 0.03})`;
    for (const [dx, dy, r] of [[0, 0, 150], [-110, 24, 104], [116, 18, 112], [30, -42, 96]]) {
      ctx.beginPath();
      ctx.ellipse(sx + dx * cloud.s, sy + dy * cloud.s, r * cloud.s, r * 0.52 * cloud.s, 0, 0, 6.29);
      ctx.fill();
    }
  }
  // Dawn fog pooling on Mirrorlake and the river.
  if (h > 5.4 && h < 9.4) {
    const fogA = 0.3 * (1 - Math.abs(h - 7.2) / 2.2);
    for (let i = 0; i < 7; i++) {
      const fx = LAKE.x - G.cam.x + Math.sin(t * 0.16 + i * 1.9) * 130;
      const fy = LAKE.y - G.cam.y + (i - 3) * 44;
      const grad = ctx.createRadialGradient(fx, fy, 8, fx, fy, 230);
      grad.addColorStop(0, `rgba(240,248,255,${fogA})`);
      grad.addColorStop(1, "rgba(240,248,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(fx, fy, 260, 74, 0, 0, 6.29); ctx.fill();
    }
  }
  // Golden hour wash, then night tint with stars and lantern pools.
  if (h > 16.8 && h < 20.4) {
    ctx.fillStyle = `rgba(255,150,70,${0.13 * (1 - Math.abs(h - 18.6) / 1.8)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (light < 0.92) {
    ctx.fillStyle = `rgba(14,22,54,${(1 - light) * 0.52})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (light < 0.35) {
      for (const star of world.stars) {
        ctx.fillStyle = `rgba(255,255,255,${(0.35 + Math.sin(t * 2 + star.twinkle) * 0.3) * (1 - light * 2)})`;
        ctx.beginPath(); ctx.arc(star.x, star.y * 0.62, star.s, 0, 6.29); ctx.fill();
      }
      // Moon with a soft halo.
      const mx = VIEW_W - 150, my = 92;
      const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 110);
      halo.addColorStop(0, "rgba(230,240,255,.5)"); halo.addColorStop(1, "rgba(230,240,255,0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(mx, my, 110, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#f2f6ff";
      ctx.beginPath(); ctx.arc(mx, my, 27, 0, 6.29); ctx.fill();
      ctx.fillStyle = "rgba(14,22,54,.88)";
      ctx.beginPath(); ctx.arc(mx + 12, my - 6, 23, 0, 6.29); ctx.fill();
    }
    // Warm light pool around Wren (wider with the travel lantern).
    const px = player.x - G.cam.x, py = player.y - G.cam.y - 16;
    const radius = player.hasLantern ? 330 : 205;
    const pool = ctx.createRadialGradient(px, py, 12, px, py, radius);
    pool.addColorStop(0, `rgba(255,214,140,${0.34 * (1 - light)})`);
    pool.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.arc(px, py, radius, 0, 6.29); ctx.fill();
  }
  // Rain streaks and splashes.
  if (G.weather === "Rain") {
    ctx.strokeStyle = "rgba(190,220,255,.55)"; ctx.lineWidth = 2; ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = (i * 173 + t * 620) % (VIEW_W + 80) - 40;
      const ry = (i * 271 + t * 980) % (VIEW_H + 60) - 30;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 24);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(30,50,90,.13)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Season wash and drifting seasonal air: spring petals, summer
  // pollen, autumn leaves, winter snow. The season turns each dawn.
  const seas = season().name;
  const tint = { Spring: "rgba(255,190,215,.06)", Summer: "rgba(255,230,150,.07)",
                 Autumn: "rgba(240,150,70,.1)", Winter: "rgba(200,225,255,.13)" }[seas];
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (light > 0.12) {
    const conf = {
      Spring: { c: "rgba(255,183,213,.85)", n: 42, fall: 26, drift: 34, r: 3.6 },
      Summer: { c: "rgba(255,236,170,.8)", n: 36, fall: -9, drift: 22, r: 2.4 },
      Autumn: { c: "rgba(232,147,74,.9)", n: 44, fall: 40, drift: 44, r: 4.2 },
      Winter: { c: "rgba(255,255,255,.92)", n: 80, fall: 52, drift: 18, r: 3 },
    }[seas];
    ctx.fillStyle = conf.c;
    for (let i = 0; i < conf.n; i++) {
      const span = VIEW_H + 60;
      const py = ((i * 197 + t * conf.fall) % span + span) % span - 30;
      const px = ((i * 311 + t * conf.drift + Math.sin(t * 1.3 + i * 2.4) * 26) % (VIEW_W + 60) + VIEW_W + 60) % (VIEW_W + 60) - 30;
      ctx.save(); ctx.translate(px, py); ctx.rotate(t * 1.6 + i);
      ctx.beginPath(); ctx.ellipse(0, 0, conf.r, conf.r * 0.55, 0, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  }
  // Gentle vignette to frame the distance.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.98);
  vig.addColorStop(0, "rgba(10,16,30,0)"); vig.addColorStop(1, "rgba(10,16,30,.3)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawBirds(ctx, t) {
  if (daylight() < 0.3) return;
  ctx.strokeStyle = "rgba(40,50,70,.8)"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
  for (const bird of world.birds) {
    const flap = Math.sin(t * 9 + bird.phase) * 6;
    ctx.beginPath();
    ctx.moveTo(bird.x - 11, bird.y - flap);
    ctx.quadraticCurveTo(bird.x - 4, bird.y + 3, bird.x, bird.y);
    ctx.quadraticCurveTo(bird.x + 4, bird.y + 3, bird.x + 11, bird.y - flap);
    ctx.stroke();
  }
}
