import { ROUTE, ringRadius, windAt } from './config.js';

// Deterministic route: same seed, same skyline, every run.
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildRoute(seed = 1912) {
  const rnd = seeded(seed);
  const rings = [];
  for (let i = 0; i < ROUTE.rings; i++) {
    rings.push({
      index: i,
      distance: ROUTE.startDistance + i * ROUTE.ringSpacing,
      x: Math.sin(i * 1.35) * 0.55 + (rnd() - 0.5) * 0.22,
      alt: 0.45 + Math.cos(i * 0.9) * 0.28 + (rnd() - 0.5) * 0.1,
      radius: ringRadius(i),
      wind: windAt(i),
      taken: false, missed: false,
    });
  }
  const parcels = [1, 3, 5, 8, 10].map((ringIndex, i) => ({
    index: i, ringIndex,
    distance: rings[ringIndex].distance + 210,
    x: rings[ringIndex].x * 0.8, alt: rings[ringIndex].alt + 0.08, taken: false,
  }));
  const fuelCans = [4, 9].map((ringIndex, i) => ({
    index: i, ringIndex,
    distance: rings[ringIndex].distance + 330,
    x: -rings[ringIndex].x * 0.6, alt: 0.32, taken: false,
  }));
  const buildings = [];
  for (let i = 0; i < 90; i++) {
    buildings.push({
      distance: 300 + i * 95 + rnd() * 60,
      side: i % 2 === 0 ? -1 : 1,
      offset: 1.15 + rnd() * 1.5,
      height: 0.25 + rnd() * 0.95,
      width: 0.16 + rnd() * 0.22,
      lit: 0.35 + rnd() * 0.6,
    });
  }
  const trees = [];
  for (let i = 0; i < 140; i++) {
    trees.push({ distance: 200 + i * 58 + rnd() * 40, side: rnd() > 0.5 ? 1 : -1, offset: 0.55 + rnd() * 1.7, size: 0.5 + rnd() });
  }
  const clouds = [];
  for (let i = 0; i < 26; i++) clouds.push({ x: rnd() * 1.6 - 0.8, y: 0.08 + rnd() * 0.3, scale: 0.6 + rnd() * 1.3, drift: 0.4 + rnd() });
  return {
    rings, parcels, fuelCans, buildings, trees, clouds,
    runwayDistance: ROUTE.startDistance + ROUTE.rings * ROUTE.ringSpacing + 700,
  };
}

export function phaseFor(state, route) {
  if (state.finished) return 'landed';
  if (state.distance < 420) return 'takeoff';
  if (state.distance > route.runwayDistance - 900) return 'landing';
  if (state.ringsPassed >= 6) return 'wind';
  return 'rings';
}
