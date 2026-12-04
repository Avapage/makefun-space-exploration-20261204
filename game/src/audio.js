// audio.js — a tiny WebAudio synthesizer for Starlight Charter. No sound files are
// shipped: every cue is an oscillator shaped in code, so the game stays fully offline
// and the dossier lists no audio assets at all.

export function createAudio() {
  return {
    ctx: null,
    muted: false,
    thrustGain: null,
    thrustOsc: null,
    enabled: false,
  };
}

export function ensureAudio(audio) {
  if (audio.ctx || audio.enabled === false) {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    audio.enabled = true;
    const osc = audio.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    const gain = audio.ctx.createGain();
    gain.gain.value = 0;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start();
    audio.thrustOsc = osc;
    audio.thrustGain = gain;
  } catch (err) {
    audio.enabled = false;
  }
}

function blip(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch (err) {
    // Sound is decoration; a failure here never stops the game.
  }
}

export function setThrustSound(audio, on) {
  if (!audio.ctx || !audio.thrustGain) return;
  try {
    const target = on && !audio.muted ? 0.045 : 0;
    audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  } catch (err) { /* ignore */ }
}

export function playScanTick(audio) { blip(audio, 880, 0.07, 'square', 0.05); }
export function playScanDone(audio) {
  blip(audio, 660, 0.12, 'sine', 0.12);
  setTimeout(() => blip(audio, 990, 0.18, 'sine', 0.12), 110);
}
export function playDiscovery(audio) {
  blip(audio, 523, 0.14, 'triangle', 0.14);
  setTimeout(() => blip(audio, 784, 0.16, 'triangle', 0.14), 120);
  setTimeout(() => blip(audio, 1046, 0.26, 'triangle', 0.14), 250);
}
export function playLand(audio) { blip(audio, 180, 0.25, 'sine', 0.16, 70); }
export function playDamage(audio) { blip(audio, 140, 0.2, 'sawtooth', 0.14, 60); }
export function playClick(audio) { blip(audio, 1200, 0.05, 'square', 0.06); }
export function playRefuel(audio) { blip(audio, 440, 0.1, 'sine', 0.1, 880); }
export function playVictory(audio) {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(audio, f, 0.3, 'triangle', 0.14), i * 140));
}
