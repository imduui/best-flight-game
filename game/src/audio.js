// Sound, synthesised live with WebAudio: engine hum, wind, ring
// chimes, touchdown thud and crash. No audio files, no network —
// every sound is an oscillator or filtered noise built in code.

export function makeAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineOsc2: null,
    engineFilter: null,
    engineGain: null,
    windSource: null,
    windFilter: null,
    windGain: null,
    muted: false,
    ready: false,
  };
}

export function ensureAudio(audio) {
  if (audio.ready) {
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Engine: two detuned saws through a lowpass, pitch follows throttle.
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  const engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 70;
  const engineOsc2 = ctx.createOscillator();
  engineOsc2.type = 'sawtooth';
  engineOsc2.frequency.value = 105;
  engineOsc.connect(engineFilter);
  engineOsc2.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(master);
  engineOsc.start();
  engineOsc2.start();
  // Wind: looped noise through a bandpass, louder with speed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const windSource = ctx.createBufferSource();
  windSource.buffer = buffer;
  windSource.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 700;
  windFilter.Q.value = 0.6;
  const windGain = ctx.createGain();
  windGain.gain.value = 0;
  windSource.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(master);
  windSource.start();
  Object.assign(audio, {
    ctx, master, engineOsc, engineOsc2, engineFilter, engineGain,
    windSource, windFilter, windGain, ready: true,
  });
}

export function updateAudio(audio, plane, flying) {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime;
  const throttle = flying ? plane.throttle : 0;
  const speed = flying ? plane.speed : 0;
  audio.engineOsc.frequency.setTargetAtTime(58 + throttle * 95, t, 0.08);
  audio.engineOsc2.frequency.setTargetAtTime(87 + throttle * 140, t, 0.08);
  audio.engineFilter.frequency.setTargetAtTime(300 + throttle * 700, t, 0.1);
  audio.engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0, t, 0.1);
  audio.windGain.gain.setTargetAtTime(Math.min(0.16, speed * 0.0022), t, 0.15);
  audio.windFilter.frequency.setTargetAtTime(400 + speed * 14, t, 0.15);
}

function blip(audio, freq, start, dur, type, vol) {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime + start;
  const osc = audio.ctx.createOscillator();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol || 0.22, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function playRingChime(audio) {
  blip(audio, 880, 0, 0.35, 'sine', 0.25);
  blip(audio, 1318, 0.08, 0.4, 'sine', 0.22);
  blip(audio, 1760, 0.16, 0.5, 'sine', 0.18);
}

export function playThud(audio) {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, t);
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.25);
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.5, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + 0.35);
}

export function playCrash(audio) {
  if (!audio.ready) return;
  const t = audio.ctx.currentTime;
  const len = audio.ctx.sampleRate * 0.6;
  const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buffer;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const gain = audio.ctx.createGain();
  gain.gain.value = 0.5;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(t);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.ready) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}
