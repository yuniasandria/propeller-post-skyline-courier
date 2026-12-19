import { VIEW } from './config.js';
import { newFlight, shotFlight, stepFlight } from './state.js';
import { drawScene } from './render.js';
import { startAudio, engineNote, chime } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width; canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1912);
const shot = params.get('shot');
let state = shot ? shotFlight(shot, seed) : newFlight(seed);
let lastScore = state.score;

const keys = new Set();
let mouse = null;
addEventListener('keydown', (e) => {
  startAudio();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyR') { state = newFlight(seed); lastScore = 0; }
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - r.left) / r.width * 2 - 1, y: (e.clientY - r.top) / r.height * 2 - 1 };
});
canvas.addEventListener('pointerdown', (e) => { startAudio(); canvas.setPointerCapture(e.pointerId); keys.add('MouseThrust'); });
addEventListener('pointerup', () => keys.delete('MouseThrust'));

function readInput() {
  const roll = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)
    + (mouse ? mouse.x * 0.55 : 0);
  const pitch = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0)
    + (mouse ? -mouse.y * 0.35 : 0);
  const throttle = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0)
    - (keys.has('ControlLeft') || keys.has('ControlRight') ? 1 : 0);
  return {
    roll: Math.max(-1.2, Math.min(1.2, roll)),
    pitch: Math.max(-1.2, Math.min(1.2, pitch)),
    throttle,
    thrust: keys.has('Space') || keys.has('MouseThrust'),
  };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) {
    const input = readInput();
    stepFlight(state, input, dt);
    engineNote(state.throttle, input.thrust);
    if (state.score > lastScore) { chime(state.finished ? 'land' : 'ring'); lastScore = state.score; }
  }
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
drawScene(ctx, state);
requestAnimationFrame(frame);

// Help line under the canvas, kept in sync with the route.
document.getElementById('help').textContent =
  'SPACE / hold mouse = thrust & climb · ← → or A/D = bank · ↑ ↓ or W/S = pitch · SHIFT/CTRL = throttle · R = restart. ' +
  'Thread 12 golden rings, snatch 5 mail parcels, grab fuel, then land soft at Skyline Field.';
