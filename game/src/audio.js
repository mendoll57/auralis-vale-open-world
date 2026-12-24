// audio.js — procedural WebAudio: no audio files, every sound is a few
// oscillators and filtered noise. A gentle plucked melody drifts over
// dawn birdsong, night crickets, lapping water and terrain footsteps,
// and the mood follows the hour so a serious place never sounds cheerful.

let ctx = null, master = null, muted = false;
let melodyTimer = 0, ambienceTimer = 0, noteIndex = 0;

// A slow pentatonic wander; minor at night, major by day.
const DAY_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33];
const NIGHT_NOTES = [440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 392.0, 440.0];

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, { type = "sine", vol = 0.16, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, { vol = 0.1, freq = 900, q = 0.8, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = freq; filter.Q.value = q;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  step(terrain) {
    const f = terrain === "sand" ? 500 : terrain === "stone" ? 1400 : 750;
    noiseBurst(0.07, { vol: 0.035, freq: f, q: 0.6 });
  },
  hoof() { noiseBurst(0.06, { vol: 0.07, freq: 420, q: 1.4 }); },
  swing() { noiseBurst(0.16, { vol: 0.12, freq: 1800, q: 2.2 }); },
  bonk() { tone(220, 0.16, { type: "triangle", vol: 0.22, slide: -120 }); },
  hurt() { tone(160, 0.22, { type: "sawtooth", vol: 0.1, slide: -60 }); },
  coin() { tone(1180, 0.1, { vol: 0.12 }); tone(1560, 0.16, { vol: 0.12, delay: 0.07 }); },
  pickup() { tone(740, 0.12, { type: "triangle", vol: 0.14, slide: 240 }); },
  quest() { [523.25, 659.25, 783.99].forEach((f, i) =>
    tone(f, 0.34, { type: "triangle", vol: 0.15, delay: i * 0.13 })); },
  fanfare() { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
    tone(f, 0.5, { type: "triangle", vol: 0.16, delay: i * 0.16 })); },
  splash() { noiseBurst(0.3, { vol: 0.14, freq: 700, q: 0.5 }); },
  cast() { noiseBurst(0.2, { vol: 0.08, freq: 2400, q: 2 }); },
  catchFish() { tone(880, 0.14, { vol: 0.14, slide: 330 }); sfx.splash(); },
  cook() { noiseBurst(0.5, { vol: 0.09, freq: 500, q: 0.4 }); tone(660, 0.2, { vol: 0.1, delay: 0.3 }); },
  buy() { sfx.coin(); tone(990, 0.14, { vol: 0.1, delay: 0.14 }); },
  neigh() { tone(620, 0.42, { type: "sawtooth", vol: 0.05, slide: -260 }); },
  meow() { tone(840, 0.28, { type: "triangle", vol: 0.09, slide: -320 }); },
  discover() { tone(659.25, 0.4, { type: "triangle", vol: 0.14 });
               tone(987.77, 0.55, { type: "triangle", vol: 0.12, delay: 0.16 }); },
  travel() { noiseBurst(0.7, { vol: 0.1, freq: 1100, q: 0.7 }); },
  bell() { tone(1318.5, 1.1, { vol: 0.07 }); },
};

// Called every frame; schedules sparse music and environment sounds.
export function updateAudio(dt, { daylightLevel, nearWater, raining }) {
  if (!ctx || muted) return;
  melodyTimer -= dt; ambienceTimer -= dt;
  if (melodyTimer <= 0) {
    melodyTimer = 2.6 + Math.random() * 2.4;
    const notes = daylightLevel > 0.35 ? DAY_NOTES : NIGHT_NOTES;
    const freq = notes[noteIndex++ % notes.length];
    tone(freq, 1.6, { type: "triangle", vol: 0.055 });
    tone(freq * 2, 0.9, { vol: 0.018, delay: 0.02 });
    if (Math.random() < 0.4) tone(freq / 2, 2.2, { type: "sine", vol: 0.04 });
  }
  if (ambienceTimer <= 0) {
    ambienceTimer = 1.4 + Math.random() * 2.2;
    if (raining) noiseBurst(1.6, { vol: 0.045, freq: 2600, q: 0.3 });
    else if (daylightLevel > 0.5 && Math.random() < 0.75) {
      // Dawn/day birdsong: two quick chirps.
      const base = 2400 + Math.random() * 900;
      tone(base, 0.09, { vol: 0.03, slide: 500 });
      tone(base * 1.12, 0.11, { vol: 0.028, slide: -350, delay: 0.14 });
    } else if (daylightLevel < 0.25) {
      // Night crickets: a soft pulsed trill.
      for (let i = 0; i < 5; i++) tone(4200, 0.045, { vol: 0.012, delay: i * 0.09 });
    }
    if (nearWater && Math.random() < 0.7) noiseBurst(0.9, { vol: 0.03, freq: 620, q: 0.4 });
  }
}
