// Tiny WebAudio engine hum + chimes, created on first input (no assets).
let ctx = null, engine = null, gain = null;
export function startAudio() {
  if (ctx || typeof AudioContext === 'undefined') return;
  ctx = new AudioContext();
  engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 72;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  gain = ctx.createGain(); gain.gain.value = 0.035;
  engine.connect(filter).connect(gain).connect(ctx.destination);
  engine.start();
}
export function engineNote(throttle, thrust) {
  if (!ctx || !engine) return;
  engine.frequency.setTargetAtTime(58 + throttle * 66 + (thrust ? 14 : 0), ctx.currentTime, 0.08);
  gain.gain.setTargetAtTime(0.025 + throttle * 0.035, ctx.currentTime, 0.1);
}
export function chime(kind) {
  if (!ctx) return;
  const notes = kind === 'ring' ? [880, 1318] : kind === 'parcel' ? [659, 988] : [523, 784, 1046];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    const t = ctx.currentTime + i * 0.09;
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + 0.34);
  });
}
