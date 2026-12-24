// input.js — keyboard, mouse and touch. WASD/arrows move, Shift sprints,
// E interacts, Space swings, Tab opens the map, J the journal, F photo
// mode, Q eats soup, M mutes, P pauses. Clicking walks to a point (or
// swings at a nearby slime); phones get a virtual stick and buttons.

import { initAudio, toggleMute } from "./audio.js";
import { LANDMARKS, VIEW_H, VIEW_W } from "./config.js";
import { $, drawBigMap, renderJournal, setPrompt, showToast } from "./hud.js";
import { G, player, world } from "./state.js";
import { dist } from "./utils.js";
import {
  advanceDialog, closeShop, eatSoup, fastTravel, interact, interactPrompt, swing,
} from "./systems.js";

export function toggleMap(force) {
  G.mapOpen = force !== undefined ? force : !G.mapOpen;
  $("mapOverlay").style.display = G.mapOpen ? "flex" : "none";
  // The full map is the whole screen's job: quest panel, minimap and the
  // other HUD panels step aside instead of peeking out from behind it.
  for (const id of ["hud", "quest", "clock", "compass", "minimapBox", "controlsHint", "prompt", "toast"]) {
    $(id).style.visibility = G.mapOpen || G.photoMode ? "hidden" : "visible";
  }
  if (G.mapOpen) drawBigMap();
}

export function toggleJournal(force) {
  G.journalOpen = force !== undefined ? force : !G.journalOpen;
  $("journal").style.display = G.journalOpen ? "flex" : "none";
  if (G.journalOpen) renderJournal();
}

function togglePhotoMode() {
  G.photoMode = !G.photoMode;
  for (const id of ["hud", "quest", "clock", "compass", "minimapBox", "controlsHint", "prompt"]) {
    $(id).style.visibility = G.photoMode ? "hidden" : "visible";
  }
  if (!G.photoMode) showToast("📷 Photo mode off", "F hides the HUD for screenshots");
}

export function bindInput(canvas, startGame) {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["tab", " ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
    }
    initAudio();
    if (!G.started && (key === "enter" || key === " ")) { startGame(); return; }
    G.keys.add(key);
    if (key === "e") interact();
    else if (key === " ") { if (G.dialog) advanceDialog(); else swing(); }
    else if (key === "tab") toggleMap();
    else if (key === "j") toggleJournal();
    else if (key === "f") togglePhotoMode();
    else if (key === "q") eatSoup();
    else if (key === "m") showToast(toggleMute() ? "🔇 Sound off" : "🔊 Sound on");
    else if (key === "p") {
      G.paused = !G.paused;
      showToast(G.paused ? "⏸ Paused" : "▶ Resumed");
    } else if (key === "escape") {
      if (G.shopOpen) closeShop();
      else if (G.mapOpen) toggleMap(false);
      else if (G.journalOpen) toggleJournal(false);
      else if (G.dialog) advanceDialog();
    }
  });
  window.addEventListener("keyup", (event) => G.keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => G.keys.clear());

  // Mouse: click walks there; clicking near a slime swings at it instead.
  canvas.addEventListener("pointerdown", (event) => {
    initAudio();
    if (!G.started || G.dialog) { if (G.dialog) advanceDialog(); return; }
    const rect = canvas.getBoundingClientRect();
    const wx = G.cam.x + ((event.clientX - rect.left) / rect.width) * VIEW_W;
    const wy = G.cam.y + ((event.clientY - rect.top) / rect.height) * VIEW_H;
    const slimeNear = world.slimes.some((s) => s.alive && dist(wx, wy, s.x, s.y) < 70);
    if (slimeNear && dist(player.x, player.y, wx, wy) < 130) {
      player.dir = Math.atan2(wy - player.y, wx - player.x);
      swing();
    } else {
      G.clickTarget = { x: wx, y: wy };
    }
  });

  // Big map: click a discovered landmark to fast-travel there.
  $("bigmap").addEventListener("pointerdown", (event) => {
    const bm = $("bigmap"), rect = bm.getBoundingClientRect();
    const wx = ((event.clientX - rect.left) / rect.width) * 3400;
    const wy = ((event.clientY - rect.top) / rect.height) * 2400;
    let best = null, bestD = 260;
    for (const landmark of LANDMARKS) {
      const d = dist(wx, wy, landmark.x, landmark.y);
      if (d < bestD) { bestD = d; best = landmark; }
    }
    if (best) fastTravel(best);
  });
  $("mapOverlay").addEventListener("pointerdown", (event) => {
    if (event.target === $("mapOverlay")) toggleMap(false);
  });
  $("journal").addEventListener("pointerdown", () => toggleJournal(false));
  $("shop").addEventListener("pointerdown", (event) => {
    if (event.target === $("shop")) closeShop();
  });
  $("dialogCard").addEventListener("pointerdown", () => advanceDialog());

  bindTouch();
}

function bindTouch() {
  const stick = $("stick"), knob = $("stickKnob");
  let stickId = null;
  const setKnob = (dx, dy) => {
    knob.style.transform = `translate(calc(-50% + ${dx * 34}px), calc(-50% + ${dy * 34}px))`;
  };
  stick.addEventListener("pointerdown", (event) => {
    stickId = event.pointerId;
    stick.setPointerCapture(stickId);
    moveStick(event);
  });
  stick.addEventListener("pointermove", (event) => {
    if (event.pointerId === stickId) moveStick(event);
  });
  const endStick = (event) => {
    if (event.pointerId !== stickId) return;
    stickId = null; G.stick.active = false; G.stick.dx = 0; G.stick.dy = 0;
    setKnob(0, 0);
  };
  stick.addEventListener("pointerup", endStick);
  stick.addEventListener("pointercancel", endStick);
  function moveStick(event) {
    const rect = stick.getBoundingClientRect();
    let dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    let dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    G.stick.active = mag > 0.14; G.stick.dx = dx; G.stick.dy = dy;
    setKnob(dx, dy);
  }
  const hold = (id, action) => {
    $(id).addEventListener("pointerdown", (event) => {
      event.preventDefault(); initAudio(); action();
    });
  };
  hold("btnInteract", () => interact());
  hold("btnSwing", () => swing());
  hold("btnMap", () => toggleMap());
}

export function refreshPrompt() {
  if (!G.photoMode) setPrompt(interactPrompt());
}
