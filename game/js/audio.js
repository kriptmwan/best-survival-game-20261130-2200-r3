// audio.js — all sound is synthesized with WebAudio. No audio files, no network.
// Short blips: swing whoosh, hit thock, pickup plip, splash, Drowned groan, cook sizzle.
export function makeAudio() {
  return { ctx: null, enabled: false };
}

export function enableAudio(a) {
  if (a.enabled) return;
  try {
    a.ctx = new (window.AudioContext || window.webkitAudioContext)();
    a.enabled = true;
  } catch { a.enabled = false; }
}

function tone(a, freq, dur, type, vol, slideTo) {
  if (!a.enabled || !a.ctx) return;
  const t0 = a.ctx.currentTime;
  const o = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  o.type = type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol ?? 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(a.ctx.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(a, dur, vol, freq) {
  if (!a.enabled || !a.ctx) return;
  const t0 = a.ctx.currentTime;
  const len = Math.floor(a.ctx.sampleRate * dur);
  const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const f = a.ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = freq ?? 1200;
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(vol ?? 0.1, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(a.ctx.destination);
  src.start(t0);
}

export function playSfx(a, name) {
  if (!a.enabled) return;
  switch (name) {
    case 'swing': noise(a, 0.14, 0.08, 2400); break;
    case 'hit': tone(a, 180, 0.12, 'square', 0.14, 70); noise(a, 0.08, 0.1, 900); break;
    case 'kill': tone(a, 320, 0.3, 'sawtooth', 0.1, 60); break;
    case 'pickup': tone(a, 660, 0.09, 'sine', 0.12, 990); break;
    case 'build': tone(a, 220, 0.15, 'triangle', 0.14, 440); tone(a, 440, 0.2, 'triangle', 0.1, 660); break;
    case 'splash': noise(a, 0.25, 0.09, 700); break;
    case 'hurt': tone(a, 140, 0.25, 'sawtooth', 0.16, 50); break;
    case 'telegraph': tone(a, 90, 0.5, 'sawtooth', 0.09, 180); break;
    case 'cook': noise(a, 0.4, 0.05, 3200); break;
    case 'eat': tone(a, 300, 0.1, 'sine', 0.1, 200); tone(a, 380, 0.12, 'sine', 0.08, 240); break;
    case 'drink': tone(a, 500, 0.15, 'sine', 0.1, 300); break;
    case 'dawn': tone(a, 523, 0.4, 'sine', 0.1); tone(a, 659, 0.4, 'sine', 0.08); tone(a, 784, 0.5, 'sine', 0.08); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(a, f, 0.35, 'triangle', 0.12), i * 130)); break;
    default: break;
  }
}
