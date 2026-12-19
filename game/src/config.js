// Propeller Post — Skyline Courier: one-button thrust, twelve golden rings,
// five mail parcels, two fuel cans and one soft landing before dusk.
export const VIEW = { width: 1280, height: 480, horizon: 205 };
export const ROUTE = {
  rings: 12,
  parcels: 5,
  fuelCans: 2,
  ringSpacing: 620,
  startDistance: 500,
  cruiseSpeed: 118,
  maxSpeed: 168,
  minSpeed: 64,
};
export const SCORE = { ring: 100, parcel: 250, fuel: 10, softLanding: 500, firmLanding: 220 };
export const PALETTE = {
  skyTop: '#2b4a7a', skyMid: '#e8845c', skyLow: '#f7c873',
  sun: '#fff3c4', farHill: '#5d6f8e', nearHill: '#3f6b4f',
  fieldA: '#69a854', fieldB: '#7fbc5e', river: '#3f9db8',
  city: '#2e3448', cityLit: '#ffd98a', ring: '#ffcf3f', ringEdge: '#fff7d6',
  planeRed: '#d63a2f', planeWhite: '#fff8ec', ink: '#16202e',
  hud: 'rgba(10,22,36,0.78)', hudLine: '#ffd98a', good: '#7be382', warn: '#ffb347',
};
export function ringRadius(index) { return 92 - index * 3.2; } // gates tighten as dusk falls
export function windAt(index) { return index >= 6 ? Math.sin(index * 1.7) * 0.55 : 0; }
