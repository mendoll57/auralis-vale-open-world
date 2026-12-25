// main.js — boots Auralis Vale: generates the valley from its seed,
// wires input, runs the frame loop (update -> world -> actors -> light
// -> HUD) and keeps the camera framing Wren with lookahead so landmarks
// pull the eye forward. Title screen pans slowly over the village.

import { initAudio, updateAudio } from "./audio.js";
import { VIEW_H, VIEW_W, WORLD_H, WORLD_W } from "./config.js";
import { $, updateHud, updateQuestPanel } from "./hud.js";
import { bindInput, refreshPrompt } from "./input.js";
import {
  drawAtmosphere, drawBirds, drawCat, drawCreatures, drawHorse,
  drawNpcs, drawParticles, drawPlayer, drawRouteGuide,
} from "./render-actors.js";
import { drawGround, drawHorizon, drawScenery } from "./render-world.js";
import { applyShotStaging } from "./shots.js";
import { G, daylight, player, resetRun } from "./state.js";
import { interactPrompt, update } from "./systems.js";
import { clamp, dist } from "./utils.js";
import { generateWorld, inWater } from "./worldgen.js";

const canvas = $("game");
const ctx = canvas.getContext("2d");

// Canvas is fixed at 1280x720 internally and CSS scales it to the stage,
// so desktop and phone portrait both stay crisp and full-bleed.
function fitCanvas() {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
}
fitCanvas();

generateWorld(G.seed);
updateQuestPanel();

export function startGame() {
  if (G.started) return;
  G.started = true;
  $("title").style.display = "none";
  $("touchUI").classList.add("on");
  initAudio();
}

$("startBtn").addEventListener("click", startGame);
$("againBtn").addEventListener("click", () => {
  resetRun();
  generateWorld(G.seed);
  $("ending").style.display = "none";
  updateQuestPanel();
});

bindInput(canvas, startGame);
applyShotStaging(startGame);

function updateCamera(dt) {
  // Lookahead: the camera leans toward travel direction and the route,
  // framing the distance instead of pinning Wren dead-centre.
  const lookX = player.x + player.vx * 0.32 - VIEW_W / 2;
  const lookY = player.y + player.vy * 0.32 - VIEW_H / 2;
  const ease = Math.min(1, dt * 4.2);
  G.cam.x += (clamp(lookX, 0, WORLD_W - VIEW_W) - G.cam.x) * ease;
  G.cam.y += (clamp(lookY, 0, WORLD_H - VIEW_H) - G.cam.y) * ease;
  if (!G.started) {
    // Cinematic title pan sweeping Sunpetal Village.
    const t = performance.now() / 1000;
    G.cam.x = clamp(1700 - VIEW_W / 2 + Math.sin(t * 0.07) * 330, 0, WORLD_W - VIEW_W);
    G.cam.y = clamp(1520 - VIEW_H / 2 + Math.cos(t * 0.05) * 130, 0, WORLD_H - VIEW_H);
  }
}

let last = performance.now();
let simT = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  simT += dt;

  const frozen = G.paused || G.shopOpen || G.mapOpen || G.journalOpen;
  if (G.started && !frozen && !G.won) update(dt, simT);
  else if (G.started && G.won) update(dt * 0.25, simT); // gentle ending drift
  updateCamera(dt);

  const shakeX = G.shakeT > 0 ? (Math.random() - 0.5) * G.shakeT * 46 : 0;
  const shakeY = G.shakeT > 0 ? (Math.random() - 0.5) * G.shakeT * 34 : 0;

  ctx.save();
  ctx.translate(-G.cam.x + shakeX, -G.cam.y + shakeY);
  drawGround(ctx, simT);
  ctx.restore();
  // Distance layer: skyline over the far ground, under the scenery.
  drawHorizon(ctx, simT);
  ctx.save();
  ctx.translate(-G.cam.x + shakeX, -G.cam.y + shakeY);
  drawScenery(ctx, simT);
  drawRouteGuide(ctx, simT);
  drawCreatures(ctx, simT);
  drawNpcs(ctx);
  drawCat(ctx, simT);
  if (!player.riding) drawHorse(ctx, simT);
  drawPlayer(ctx, simT);
  drawParticles(ctx);
  drawBirds(ctx, simT);
  ctx.restore();

  drawAtmosphere(ctx, simT, frozen ? 0 : dt);
  if (G.fadeT > 0) {
    ctx.fillStyle = `rgba(10,14,26,${G.fadeT * 0.82})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  updateHud();
  if (!G.photoMode) {
    const prompt = $("prompt");
    const html = G.started && !frozen ? interactPrompt() : "";
    if (prompt.innerHTML !== html) refreshPrompt();
    prompt.style.display = html ? "block" : "none";
  }
  updateAudio(dt, {
    daylightLevel: daylight(),
    nearWater: inWater(player.x, player.y, 190),
    raining: G.weather === "Rain",
  });
  void dist;
}

updateCamera(1);
requestAnimationFrame(frame);
