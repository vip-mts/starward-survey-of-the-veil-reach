// audio.js — every sound is synthesized with WebAudio: no audio files,
// no network. A low ambient pad, a thrust rumble, a scan ping, a discovery
// chime and an alarm. Created on the first user gesture (browsers require
// one); silent until then.

export function makeAudio() {
  return {
    ctx: null,
    master: null,
    thrustGain: null,
    thrustOsc: null,
    padOsc: null,
    muted: false,
    ready: false,
  };
}

export function ensureAudio(audio) {
  if (audio.ready) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    audio.ctx = ctx;
    audio.master = master;

    // Ambient pad: two detuned sines, very quiet, always on once started.
    const padGain = ctx.createGain();
    padGain.gain.value = 0.035;
    padGain.connect(master);
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 55 * 1.5;
    o1.connect(padGain);
    o2.connect(padGain);
    o1.start();
    o2.start();
    audio.padOsc = o1;

    // Thrust rumble: a sawtooth through a low-pass, gain follows thrust.
    const thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const tOsc = ctx.createOscillator();
    tOsc.type = 'sawtooth';
    tOsc.frequency.value = 48;
    tOsc.connect(filter);
    filter.connect(thrustGain);
    thrustGain.connect(master);
    tOsc.start();
    audio.thrustGain = thrustGain;
    audio.thrustOsc = tOsc;

    audio.ready = true;
  } catch (e) {
    audio.ready = false;
  }
}

export function setThrustSound(audio, on) {
  if (!audio.ready || !audio.thrustGain) return;
  const t = audio.ctx.currentTime;
  audio.thrustGain.gain.setTargetAtTime(on ? 0.11 : 0, t, 0.08);
}

function blip(audio, freq, dur, type, vol, when = 0) {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function playScanPing(audio) {
  blip(audio, 880, 0.35, 'sine', 0.16);
  blip(audio, 1320, 0.3, 'sine', 0.08, 0.06);
}

export function playDiscovery(audio) {
  // A small rising chime: the moment a discovery lands.
  blip(audio, 523.25, 0.5, 'triangle', 0.2);
  blip(audio, 659.25, 0.5, 'triangle', 0.2, 0.09);
  blip(audio, 783.99, 0.7, 'triangle', 0.22, 0.18);
  blip(audio, 1046.5, 0.9, 'sine', 0.14, 0.27);
}

export function playAlarm(audio) {
  blip(audio, 220, 0.25, 'square', 0.1);
  blip(audio, 174, 0.25, 'square', 0.1, 0.28);
}

export function playClick(audio) {
  blip(audio, 660, 0.08, 'sine', 0.1);
}

export function playDock(audio) {
  blip(audio, 392, 0.4, 'sine', 0.15);
  blip(audio, 523.25, 0.5, 'sine', 0.15, 0.12);
}
