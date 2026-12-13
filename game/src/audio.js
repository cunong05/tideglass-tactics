// Tiny WebAudio synth: every sound is generated, nothing is loaded.
// A soft tide-pad loop under short blips for moves, hits, heals and fanfares.
let ctx = null;
let muted = false;
let padTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  if (ctx) startPad();
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.12, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const g = ctx.createGain(); g.gain.value = gain;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}

export function sfx(name) {
  if (!ctx || muted) return;
  if (name === 'select') tone(660, 0.07, 'triangle', 0.05);
  else if (name === 'move') { tone(330, 0.09, 'triangle', 0.05, 120); tone(440, 0.09, 'triangle', 0.04, 80, 0.07); }
  else if (name === 'hit') { noise(0.12, 0.14); tone(180, 0.14, 'square', 0.06, -90); }
  else if (name === 'miss') tone(520, 0.16, 'sine', 0.05, -260);
  else if (name === 'boom') { noise(0.4, 0.22); tone(90, 0.4, 'sine', 0.16, -40); }
  else if (name === 'heal') { tone(523, 0.18, 'sine', 0.06); tone(659, 0.18, 'sine', 0.06, 0, 0.1); tone(784, 0.26, 'sine', 0.06, 0, 0.2); }
  else if (name === 'die') { tone(392, 0.3, 'triangle', 0.08, -220); noise(0.25, 0.08); }
  else if (name === 'turn') tone(880, 0.08, 'triangle', 0.04);
  else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, 0, i * 0.13));
  else if (name === 'lose') [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, 0, i * 0.16));
}

// Slow two-chord pad, quiet enough to sit under the blips.
function startPad() {
  const chords = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [165, 208, 247]];
  let i = 0;
  const play = () => {
    if (!muted) for (const f of chords[i % chords.length]) tone(f, 3.4, 'sine', 0.016);
    i++;
  };
  play();
  padTimer = setInterval(play, 3400);
}
