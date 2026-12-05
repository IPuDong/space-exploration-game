// Sound, synthesized live with WebAudio — no audio files, no network. A tiny
// blip for a scan, a chime for a find, a thud for a hit, a soft engine hum
// while thrusting. Everything is guarded: if the browser has no audio, the
// game plays silent and never throws.

export function createAudio() {
  return { ctx: null, muted: false, hum: null, humGain: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
  } catch {
    return null;
  }
  return audio.ctx;
}

/** A short tone: frequency in Hz, length in seconds, kind of wave, volume. */
export function blip(audio, freq, seconds, kind, volume) {
  if (!audio || audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume ?? 0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Silent is fine.
  }
}

export function soundScan(audio) {
  blip(audio, 880, 0.18, 'sine', 0.07);
  setTimeout(() => blip(audio, 1320, 0.22, 'sine', 0.05), 90);
}

export function soundFound(audio) {
  blip(audio, 523, 0.14, 'triangle', 0.08);
  setTimeout(() => blip(audio, 659, 0.14, 'triangle', 0.08), 110);
  setTimeout(() => blip(audio, 784, 0.24, 'triangle', 0.08), 220);
}

export function soundMine(audio) {
  blip(audio, 220, 0.1, 'square', 0.05);
  setTimeout(() => blip(audio, 330, 0.12, 'square', 0.04), 80);
}

export function soundHit(audio) {
  blip(audio, 90, 0.25, 'sawtooth', 0.12);
}

export function soundWin(audio) {
  [523, 659, 784, 1047].forEach((freq, index) => {
    setTimeout(() => blip(audio, freq, 0.3, 'triangle', 0.08), index * 140);
  });
}

export function soundLose(audio) {
  [392, 311, 233].forEach((freq, index) => {
    setTimeout(() => blip(audio, freq, 0.35, 'sawtooth', 0.06), index * 180);
  });
}

/** Start or stop the soft engine hum while thrusting. */
export function setHum(audio, on) {
  if (!audio || audio.muted) on = false;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    if (on && !audio.hum) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      gain.gain.value = 0.025;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      audio.hum = osc;
      audio.humGain = gain;
    } else if (!on && audio.hum) {
      audio.hum.stop();
      audio.hum = null;
      audio.humGain = null;
    }
  } catch {
    // Silent is fine.
  }
}
