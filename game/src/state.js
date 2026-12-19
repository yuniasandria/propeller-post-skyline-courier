import { ROUTE, SCORE } from './config.js';
import { buildRoute, phaseFor } from './world.js';

export function newFlight(seed = 1912) {
  const route = buildRoute(seed);
  return {
    route, seed, time: 0, distance: 0,
    x: 0, alt: 0.16, vx: 0, valt: 0,
    speed: 72, heading: 84, fuel: 100, throttle: 0.55,
    score: 0, ringsPassed: 0, ringsMissed: 0, parcels: 0,
    thrustHeld: false, finished: false, crashed: false,
    message: 'Hold SPACE to climb — thread the golden rings!',
    messageUntil: 6, landingRate: 0, propAngle: 0,
  };
}

export function shotFlight(kind, seed = 1912) {
  const s = newFlight(seed);
  const ring = (i) => s.route.rings[i];
  if (kind === 'takeoff') {
    Object.assign(s, { distance: 330, x: -0.12, alt: 0.3, speed: 96, heading: 82, fuel: 97, score: 0, time: 4.2, throttle: 0.8, thrustHeld: true, message: 'Takeoff — first ring ahead!' });
  } else if (kind === 'rings') {
    Object.assign(s, { distance: ring(3).distance - 260, x: ring(3).x * 0.85, alt: ring(3).alt, speed: 124, heading: 91, fuel: 78, score: 950, ringsPassed: 3, parcels: 2, time: 31, throttle: 0.66, message: 'Parcel aboard +250 — ring 4 ahead' });
    s.route.rings.slice(0, 3).forEach((r) => { r.taken = true; });
    s.route.parcels.slice(0, 2).forEach((p) => { p.taken = true; });
  } else if (kind === 'wind') {
    Object.assign(s, { distance: ring(8).distance - 300, x: ring(8).x + 0.34, alt: ring(8).alt + 0.12, speed: 138, heading: 97, fuel: 46, score: 2450, ringsPassed: 8, parcels: 4, time: 58, throttle: 0.74, message: 'Crosswind! Lean into the gust' });
    s.route.rings.slice(0, 8).forEach((r) => { r.taken = true; });
    s.route.parcels.slice(0, 4).forEach((p) => { p.taken = true; });
  } else { // landing
    Object.assign(s, { distance: s.route.runwayDistance - 760, x: 0.05, alt: 0.36, speed: 88, heading: 90, fuel: 31, score: 3420, ringsPassed: 12, parcels: 5, time: 84, throttle: 0.32, message: 'Final approach — ease her down gently' });
    s.route.rings.forEach((r) => { r.taken = true; });
    s.route.parcels.forEach((p) => { p.taken = true; });
  }
  s.messageUntil = 999;
  s.propAngle = s.time * 31;
  s.phase = phaseFor(s, s.route);
  return s;
}

export function stepFlight(s, input, dt) {
  if (s.finished || s.crashed) return s;
  s.time += dt;
  s.propAngle += dt * (18 + s.throttle * 26);
  const lift = input.thrust ? 1.55 : -0.92;
  s.valt += lift * dt * 0.55;
  s.valt += input.pitch * dt * 0.8;
  s.valt *= Math.pow(0.12, dt);
  s.alt += s.valt * dt;
  const next = s.route.rings.find((r) => !r.taken && !r.missed);
  const wind = next && next.index >= 6 ? Math.sin(s.time * 1.4) * 0.16 : 0;
  s.vx += (input.roll * 1.5 + wind) * dt;
  s.vx *= Math.pow(0.08, dt);
  s.x += s.vx * dt;
  s.x = Math.max(-1.25, Math.min(1.25, s.x));
  s.alt = Math.max(0, Math.min(1.05, s.alt));
  s.throttle = Math.max(0.12, Math.min(1, s.throttle + input.throttle * dt * 0.5));
  const target = ROUTE.minSpeed + s.throttle * (ROUTE.maxSpeed - ROUTE.minSpeed) - Math.max(0, s.valt) * 14;
  s.speed += (target - s.speed) * Math.min(1, dt * 1.6);
  s.heading = 90 + s.vx * 22 + Math.sin(s.distance * 0.001) * 3;
  s.distance += s.speed * dt * 2.35;
  s.fuel = Math.max(0, s.fuel - dt * (0.55 + s.throttle * 0.85));
  s.thrustHeld = !!input.thrust;

  for (const ring of s.route.rings) {
    if (ring.taken || ring.missed || s.distance < ring.distance) continue;
    const dx = Math.abs(s.x - ring.x), da = Math.abs(s.alt - ring.alt);
    if (dx < 0.34 && da < 0.3) {
      ring.taken = true; s.ringsPassed++; s.score += SCORE.ring;
      say(s, `Ring ${ring.index + 1} threaded +${SCORE.ring}`);
    } else {
      ring.missed = true; s.ringsMissed++;
      say(s, `Ring ${ring.index + 1} missed — the post still flies`);
    }
  }
  for (const parcel of s.route.parcels) {
    if (!parcel.taken && Math.abs(s.distance - parcel.distance) < 46 && Math.abs(s.x - parcel.x) < 0.4 && Math.abs(s.alt - parcel.alt) < 0.34) {
      parcel.taken = true; s.parcels++; s.score += SCORE.parcel;
      say(s, `Mail parcel snatched +${SCORE.parcel}`);
    }
  }
  for (const can of s.route.fuelCans) {
    if (!can.taken && Math.abs(s.distance - can.distance) < 46 && Math.abs(s.x - can.x) < 0.42 && Math.abs(s.alt - can.alt) < 0.36) {
      can.taken = true; s.fuel = Math.min(100, s.fuel + 34);
      say(s, 'Fuel can aboard +34');
    }
  }
  if (s.alt <= 0.015 && s.distance > 500 && s.distance < s.route.runwayDistance - 650) {
    s.crashed = true; say(s, 'Down in the fields — press R to fly again', 99);
  }
  if (s.fuel <= 0 && s.alt <= 0.02) { s.crashed = true; say(s, 'Out of fuel — press R to fly again', 99); }
  if (s.distance >= s.route.runwayDistance) {
    s.finished = true;
    s.landingRate = Math.abs(s.valt) * 6 + Math.max(0, s.speed - 96) * 0.04;
    const bonus = s.landingRate < 2 ? SCORE.softLanding : SCORE.firmLanding;
    s.score += bonus + Math.round(s.fuel) * SCORE.fuel;
    say(s, s.landingRate < 2 ? `Soft landing! +${bonus}` : `Firm landing +${bonus}`, 99);
  }
  s.phase = phaseFor(s, s.route);
  return s;
}

function say(s, text, hold = 3.2) { s.message = text; s.messageUntil = s.time + hold; }
export function finalScore(s) { return s.score; }
