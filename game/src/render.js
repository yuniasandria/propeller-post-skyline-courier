import { VIEW, PALETTE } from './config.js';

const W = VIEW.width, H = VIEW.height, HORIZON = VIEW.horizon;

// Project a world point (lateral x, altitude alt, metres ahead) to screen space.
export function project(s, x, alt, ahead) {
  const depth = Math.max(18, ahead);
  const scale = 620 / depth;
  return {
    x: W / 2 + (x - s.x * 0.72) * 430 * scale,
    y: HORIZON + (0.52 - alt) * 300 * scale + depth * 0.012,
    scale,
  };
}

export function drawScene(ctx, s) {
  drawSky(ctx, s);
  drawHills(ctx, s);
  drawGround(ctx, s);
  drawRiver(ctx, s);
  drawCity(ctx, s);
  drawTrees(ctx, s);
  if (s.phase === 'landing' || s.phase === 'landed' || s.distance > s.route.runwayDistance - 1500) drawRunway(ctx, s);
  drawPickups(ctx, s);
  drawRings(ctx, s);
  drawPlane(ctx, s);
  drawHud(ctx, s);
  if (s.phase === 'takeoff') drawTitle(ctx, s);
  if (s.finished || s.crashed) drawEndCard(ctx, s);
}

function drawSky(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.55, '#c96a6b');
  g.addColorStop(0.82, PALETTE.skyMid); g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 42);
  // Low sun, slightly right of the route.
  const sunX = W * 0.68 - s.x * 36, sunY = HORIZON - 58;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,243,196,0.95)'); glow.addColorStop(0.25, 'rgba(255,205,120,0.55)'); glow.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = PALETTE.sun; ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  for (const cloud of s.route.clouds) {
    const cx = ((cloud.x - s.x * 0.12 - s.time * 0.004 * cloud.drift + 1.2) % 2.4 - 1.2) * W * 0.62 + W / 2;
    const cy = cloud.y * HORIZON + 18;
    ctx.fillStyle = 'rgba(255,226,205,0.82)';
    for (const [dx, dy, r] of [[0, 0, 30], [-34, 7, 22], [36, 8, 24], [4, -13, 22]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * cloud.scale, cy + dy * cloud.scale, r * cloud.scale * 1.5, r * cloud.scale * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(30,34,54,0.75)';
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 197 + s.time * 14) % (W + 120)) - 60, by = 52 + (i % 3) * 26 + Math.sin(s.time * 2 + i) * 4;
    ctx.beginPath(); ctx.moveTo(bx - 9, by); ctx.quadraticCurveTo(bx - 3, by - 6, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 6, bx + 9, by); ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(30,34,54,0.75)'; ctx.stroke();
  }
}

function hillLayer(ctx, s, base, amp, color, speed, seedOff) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, HORIZON + 4);
  for (let px = 0; px <= W; px += 32) {
    const t = px / W * 6 + s.distance * speed + seedOff;
    const y = base - Math.abs(Math.sin(t)) * amp - Math.sin(t * 2.7) * amp * 0.3;
    ctx.lineTo(px, y);
  }
  ctx.lineTo(W, HORIZON + 4); ctx.closePath(); ctx.fill();
}
function drawHills(ctx, s) {
  hillLayer(ctx, s, HORIZON - 6, 74, 'rgba(93,111,142,0.85)', 0.00035, 2.1);
  hillLayer(ctx, s, HORIZON + 2, 46, 'rgba(63,107,79,0.92)', 0.0008, 5.4);
}

function drawGround(ctx, s) {
  const rows = 26;
  for (let i = rows - 1; i >= 0; i--) {
    const ahead0 = 30 + Math.pow(i / rows, 1.7) * 2600;
    const ahead1 = 30 + Math.pow((i + 1) / rows, 1.7) * 2600;
    const y0 = groundY(ahead0), y1 = groundY(ahead1);
    const band = Math.floor((s.distance + ahead0) / 180) % 2 === 0;
    ctx.fillStyle = band ? PALETTE.fieldA : PALETTE.fieldB;
    ctx.fillRect(0, y1, W, Math.max(1, y0 - y1 + 1));
    // Field stripes converging toward the route.
    ctx.strokeStyle = 'rgba(46,94,52,0.35)'; ctx.lineWidth = Math.max(1, 90 / ahead0);
    for (const lane of [-2.4, -1.6, -0.8, 0.8, 1.6, 2.4]) {
      const a = project(s, lane, 0, ahead0), b = project(s, lane, 0, ahead1);
      ctx.beginPath(); ctx.moveTo(a.x, y0); ctx.lineTo(b.x, y1); ctx.stroke();
    }
  }
  const shade = ctx.createLinearGradient(0, HORIZON, 0, H);
  shade.addColorStop(0, 'rgba(247,200,115,0.20)'); shade.addColorStop(1, 'rgba(20,40,30,0.16)');
  ctx.fillStyle = shade; ctx.fillRect(0, HORIZON, W, H - HORIZON);
}
function groundY(ahead) { return HORIZON + 275 * (620 / (620 + ahead)) * 0.62 + ahead * 0.004; }

function drawRiver(ctx, s) {
  ctx.fillStyle = PALETTE.river;
  ctx.beginPath();
  const left = [], right = [];
  for (let i = 0; i <= 22; i++) {
    const ahead = 40 + Math.pow(i / 22, 1.6) * 2400;
    const centre = -1.55 + Math.sin((s.distance + ahead) * 0.0016) * 0.55;
    left.push(project(s, centre - 0.16, 0, ahead)); right.push(project(s, centre + 0.16, 0, ahead));
  }
  left.forEach((p, i) => { const y = groundY(40 + Math.pow(i / 22, 1.6) * 2400); i === 0 ? ctx.moveTo(p.x, y) : ctx.lineTo(p.x, y); });
  right.reverse().forEach((p, j) => { const i = 22 - j; ctx.lineTo(p.x, groundY(40 + Math.pow(i / 22, 1.6) * 2400)); });
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
}

function drawCity(ctx, s) {
  const visible = s.route.buildings
    .map((b) => ({ b, ahead: b.distance - s.distance }))
    .filter((v) => v.ahead > 30 && v.ahead < 2400)
    .sort((a, b) => b.ahead - a.ahead);
  for (const { b, ahead } of visible) {
    const base = project(s, b.side * b.offset, 0, ahead);
    const top = project(s, b.side * b.offset, b.height, ahead);
    const w = Math.max(3, b.width * 430 * base.scale);
    const yBase = groundY(ahead);
    ctx.fillStyle = PALETTE.city;
    ctx.fillRect(base.x - w / 2, top.y, w, Math.max(2, yBase - top.y));
    ctx.fillStyle = 'rgba(255,217,138,0.9)';
    const cols = Math.max(1, Math.floor(w / 13)), rowsN = Math.max(1, Math.floor((yBase - top.y) / 15));
    for (let cx = 0; cx < cols; cx++) for (let ry = 0; ry < rowsN; ry++) {
      if ((cx * 7 + ry * 13 + Math.floor(b.distance)) % 5 < b.lit * 5) {
        ctx.fillRect(base.x - w / 2 + 4 + cx * 13, top.y + 6 + ry * 15, 5, 7);
      }
    }
  }
}

function drawTrees(ctx, s) {
  const visible = s.route.trees
    .map((t) => ({ t, ahead: t.distance - s.distance }))
    .filter((v) => v.ahead > 25 && v.ahead < 1800)
    .sort((a, b) => b.ahead - a.ahead);
  for (const { t, ahead } of visible) {
    const p = project(s, t.side * t.offset, 0, ahead);
    const y = groundY(ahead), h = Math.min(90, 46 * t.size * p.scale);
    ctx.strokeStyle = '#4a3626'; ctx.lineWidth = Math.max(1, h * 0.08);
    ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x, y - h * 0.45); ctx.stroke();
    ctx.fillStyle = '#2f6b3e';
    ctx.beginPath(); ctx.arc(p.x, y - h * 0.72, h * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f8a50';
    ctx.beginPath(); ctx.arc(p.x - h * 0.16, y - h * 0.86, h * 0.22, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRunway(ctx, s) {
  const near = Math.max(20, s.route.runwayDistance - s.distance - 60);
  const far = near + 900;
  const a = project(s, -0.52, 0, near), b = project(s, 0.52, 0, near);
  const c = project(s, 0.52, 0, far), d = project(s, -0.52, 0, far);
  const yN = groundY(near), yF = groundY(far);
  ctx.fillStyle = '#39404e';
  ctx.beginPath(); ctx.moveTo(a.x, yN); ctx.lineTo(b.x, yN); ctx.lineTo(c.x, yF); ctx.lineTo(d.x, yF); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff8ec'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(a.x, yN); ctx.lineTo(d.x, yF); ctx.moveTo(b.x, yN); ctx.lineTo(c.x, yF); ctx.stroke();
  ctx.fillStyle = '#fff8ec';
  for (let i = 0; i < 7; i++) {
    const ahead = near + i * 120, p = project(s, 0, 0, ahead), y = groundY(ahead);
    const w = Math.max(2, 7 * p.scale), h = Math.max(2, 26 * p.scale);
    ctx.fillRect(p.x - w / 2, y - h, w, h);
  }
  // Threshold lights + windsock: the destination reads at a glance.
  for (const side of [-0.42, 0.42]) {
    const p = project(s, side, 0, near + 40), y = groundY(near + 40);
    ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(p.x, y - 8, 7, 0, Math.PI * 2); ctx.fill();
  }
  const sock = project(s, 0.62, 0.22, near + 260);
  ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(sock.x, groundY(near + 260)); ctx.lineTo(sock.x, sock.y); ctx.stroke();
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath(); ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x + 42, sock.y + 7); ctx.lineTo(sock.x, sock.y + 15); ctx.closePath(); ctx.fill();
  label(ctx, 'SKYLINE FIELD', W / 2, 104, 22, '#fff8ec');
}

function drawRings(ctx, s) {
  const visible = s.route.rings
    .map((r) => ({ r, ahead: r.distance - s.distance }))
    .filter((v) => v.ahead > -40 && v.ahead < 2600 && !v.r.taken)
    .sort((a, b) => b.ahead - a.ahead);
  for (const { r, ahead } of visible) {
    const p = project(s, r.x, r.alt, Math.max(30, ahead));
    const radius = Math.max(6, r.radius * p.scale * 0.66);
    const next = s.route.rings.find((q) => !q.taken && !q.missed);
    const isNext = next && next.index === r.index;
    ctx.save();
    ctx.shadowColor = 'rgba(255,190,40,0.85)'; ctx.shadowBlur = isNext ? 26 : 10;
    ctx.strokeStyle = r.missed ? 'rgba(190,190,190,0.55)' : PALETTE.ring;
    ctx.lineWidth = Math.max(3, radius * 0.11);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, radius * 0.82, radius, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = PALETTE.ringEdge; ctx.lineWidth = Math.max(1.5, radius * 0.035);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, radius * 0.82, radius, 0, 0, Math.PI * 2); ctx.stroke();
    // Pennant flags on the rim, fluttering with the crosswind.
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.sin(s.time * 3 + i) * 0.06;
      const fx = p.x + Math.cos(a) * radius * 0.82, fy = p.y + Math.sin(a) * radius;
      ctx.fillStyle = i % 2 ? PALETTE.planeRed : '#fff8ec';
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + radius * 0.2, fy + radius * 0.07); ctx.lineTo(fx, fy + radius * 0.15); ctx.closePath(); ctx.fill();
    }
    if (isNext) label(ctx, `RING ${r.index + 1}`, p.x, Math.max(92, p.y - radius - 14), Math.min(24, Math.max(13, radius * 0.3)), '#fff3c4');
    ctx.restore();
  }
}

function drawPickups(ctx, s) {
  for (const parcel of s.route.parcels) {
    const ahead = parcel.distance - s.distance;
    if (parcel.taken || ahead < 20 || ahead > 2200) continue;
    const p = project(s, parcel.x, parcel.alt + Math.sin(s.time * 2.4 + parcel.index) * 0.02, ahead);
    const w = Math.max(8, 44 * p.scale), h = w * 0.72;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(s.time * 2 + parcel.index) * 0.14);
    ctx.fillStyle = '#b07a45'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(-w / 2, -h * 0.12, w, h * 0.24);
    ctx.strokeStyle = '#fff8ec'; ctx.lineWidth = Math.max(1.5, w * 0.05);
    ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.moveTo(0, -h / 2); ctx.lineTo(0, h / 2); ctx.stroke();
    ctx.fillStyle = '#d63a2f'; ctx.beginPath(); ctx.arc(w * 0.28, -h * 0.24, w * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (ahead < 900) label(ctx, 'MAIL', p.x, p.y - h, 14, '#ffe9bd');
  }
  for (const can of s.route.fuelCans) {
    const ahead = can.distance - s.distance;
    if (can.taken || ahead < 20 || ahead > 2200) continue;
    const p = project(s, can.x, can.alt, ahead);
    const w = Math.max(8, 36 * p.scale), h = w * 1.25;
    ctx.fillStyle = '#c93b31'; roundRect(ctx, p.x - w / 2, p.y - h / 2, w, h, 5); ctx.fill();
    ctx.fillStyle = '#fff8ec'; ctx.font = `900 ${Math.max(10, w * 0.52)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('F', p.x, p.y + 1);
    if (ahead < 900) label(ctx, 'FUEL', p.x, p.y - h * 0.85, 14, '#ffd2c9');
  }
}

// Chase view: the little red post plane, big in frame, banking with the stick.
export function drawPlane(ctx, s) {
  const cx = W / 2 + s.vx * 46;
  const cy = H * 0.66 - s.alt * 118 + Math.sin(s.time * 2.2) * 3;
  const bank = Math.max(-0.5, Math.min(0.5, s.vx * 0.55));
  const pitch = Math.max(-0.22, Math.min(0.22, -s.valt * 0.5));
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(bank);
  // Shadow on the fields below.
  ctx.restore();
  ctx.fillStyle = 'rgba(20,40,26,0.30)';
  ctx.beginPath(); ctx.ellipse(cx + 26, H - 34 - s.alt * 22, 92 - s.alt * 26, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(bank); ctx.scale(1, 1 + pitch * 0.4);
  // Tailplane + fin.
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath(); ctx.moveTo(-16, 34); ctx.lineTo(-86, 58); ctx.lineTo(-78, 72); ctx.lineTo(-8, 52); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(16, 34); ctx.lineTo(86, 58); ctx.lineTo(78, 72); ctx.lineTo(8, 52); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(-7, -34); ctx.lineTo(10, -40); ctx.lineTo(14, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff8ec'; ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('✉', 2, -12);
  // Main wing, cream with red tips and roundels.
  const wingGrad = ctx.createLinearGradient(-230, 0, 230, 0);
  wingGrad.addColorStop(0, PALETTE.planeRed); wingGrad.addColorStop(0.14, PALETTE.planeWhite);
  wingGrad.addColorStop(0.86, PALETTE.planeWhite); wingGrad.addColorStop(1, PALETTE.planeRed);
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-196, 30); ctx.quadraticCurveTo(-120, -2, -34, 6); ctx.lineTo(34, 6);
  ctx.quadraticCurveTo(110, -4, 196, 30); ctx.quadraticCurveTo(120, 40, 30, 34);
  ctx.lineTo(-30, 34); ctx.quadraticCurveTo(-110, 42, -196, 30); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,30,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2b4a7a'; ctx.beginPath(); ctx.arc(side * 142, 20, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8ec'; ctx.beginPath(); ctx.arc(side * 142, 20, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.planeRed; ctx.beginPath(); ctx.arc(side * 142, 20, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  // Fuselage tapering to the nose, mail stripe along the spine.
  const body = ctx.createLinearGradient(0, -46, 0, 66);
  body.addColorStop(0, '#ff7a5c'); body.addColorStop(0.45, PALETTE.planeRed); body.addColorStop(1, '#9e241c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -58); ctx.quadraticCurveTo(30, -30, 27, 18); ctx.quadraticCurveTo(24, 54, 9, 68);
  ctx.lineTo(-9, 68); ctx.quadraticCurveTo(-24, 54, -27, 18); ctx.quadraticCurveTo(-30, -30, 0, -58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff8ec'; ctx.fillRect(-5, -50, 10, 104);
  // Canopy glass with the pilot's scarf streaming.
  ctx.fillStyle = '#bfe6f2';
  ctx.beginPath(); ctx.ellipse(0, -8, 17, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-6, -18, 6, 12, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, 6);
  ctx.quadraticCurveTo(30, 22 + Math.sin(s.time * 9) * 5, 52, 34 + Math.sin(s.time * 9 + 1) * 7); ctx.stroke();
  // Propeller disc at the nose.
  ctx.save(); ctx.translate(0, -60);
  ctx.fillStyle = 'rgba(240,240,230,0.20)'; ctx.beginPath(); ctx.ellipse(0, 0, 58, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(s.propAngle) * 0.24);
  ctx.fillStyle = 'rgba(60,44,32,0.85)';
  ctx.beginPath(); ctx.ellipse(-30, 0, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(30, 0, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function label(ctx, text, x, y, size, color) {
  ctx.save();
  ctx.font = `900 ${size}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size * 0.22); ctx.strokeStyle = 'rgba(16,28,44,0.85)';
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawHud(ctx, s) {
  const altFt = Math.round(s.alt * 2400 + 180);
  const spdKt = Math.round(s.speed);
  const hdg = String(Math.round(((s.heading % 360) + 360) % 360)).padStart(3, '0');
  ctx.save();
  ctx.fillStyle = PALETTE.hud; roundRect(ctx, 14, 12, W - 28, 58, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  const cells = [
    ['ALT', `${altFt} FT`], ['SPD', `${spdKt} KT`], ['HDG', `${hdg}°`],
    ['SCORE', `${s.score}`], ['RINGS', `${s.ringsPassed}/12`], ['MAIL', `${s.parcels}/5`],
  ];
  cells.forEach(([name, value], i) => {
    const x = 52 + i * 148;
    ctx.fillStyle = '#ffd98a'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(name, x, 28);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText(value, x, 54);
  });
  // Fuel gauge, lit amber, red when the can matters.
  const fx = W - 300;
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 13px system-ui, sans-serif'; ctx.fillText('FUEL', fx, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, fx, 40, 252, 18, 9); ctx.fill();
  ctx.fillStyle = s.fuel < 24 ? '#ff5a4a' : s.fuel < 45 ? PALETTE.warn : PALETTE.good;
  roundRect(ctx, fx, 40, Math.max(10, 252 * s.fuel / 100), 18, 9); ctx.fill();
  ctx.fillStyle = '#16202e'; ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(s.fuel)}%`, fx + 126, 50);
  // Route progress: takeoff dot, ring ticks, runway flag.
  const px = 250, pw = W - 330, py = H - 22;
  ctx.fillStyle = 'rgba(10,22,36,0.72)'; roundRect(ctx, px - 18, py - 15, pw + 36, 30, 15); ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,236,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + pw, py); ctx.stroke();
  s.route.rings.forEach((r) => {
    const x = px + pw * r.distance / s.route.runwayDistance;
    ctx.fillStyle = r.taken ? PALETTE.good : r.missed ? '#9aa3ad' : PALETTE.ring;
    ctx.beginPath(); ctx.arc(x, py, 6, 0, Math.PI * 2); ctx.fill();
  });
  const planeX = px + pw * Math.min(1, s.distance / s.route.runwayDistance);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('✈', planeX, py - 1);
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('SKYLINE FIELD', px + pw, py - 24);
  // Lit instrument cluster, bottom-left: attitude ball + throttle.
  drawGauge(ctx, 66, H - 92, 38, 'ATT', (ctx2, r) => {
    ctx2.save(); ctx2.beginPath(); ctx2.arc(0, 0, r - 5, 0, Math.PI * 2); ctx2.clip();
    ctx2.rotate(Math.max(-0.5, Math.min(0.5, s.vx * 0.55)));
    ctx2.fillStyle = '#4a90c4'; ctx2.fillRect(-r, -r + s.valt * 16, r * 2, r);
    ctx2.fillStyle = '#8a5a30'; ctx2.fillRect(-r, s.valt * 16, r * 2, r);
    ctx2.restore();
    ctx2.strokeStyle = '#ffd23f'; ctx2.lineWidth = 3;
    ctx2.beginPath(); ctx2.moveTo(-18, 0); ctx2.lineTo(-6, 0); ctx2.moveTo(6, 0); ctx2.lineTo(18, 0); ctx2.stroke();
  });
  drawGauge(ctx, 156, H - 92, 38, 'THR', (ctx2, r) => {
    ctx2.strokeStyle = 'rgba(255,255,255,0.25)'; ctx2.lineWidth = 8;
    ctx2.beginPath(); ctx2.arc(0, 0, r - 11, Math.PI * 0.75, Math.PI * 2.25); ctx2.stroke();
    ctx2.strokeStyle = s.thrustHeld ? '#7be382' : '#ffd23f';
    ctx2.beginPath(); ctx2.arc(0, 0, r - 11, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * s.throttle)); ctx2.stroke();
    ctx2.fillStyle = '#fff'; ctx2.font = '900 16px system-ui, sans-serif'; ctx2.textAlign = 'center';
    ctx2.fillText(`${Math.round(s.throttle * 100)}`, 0, 5);
  });
  if (s.time < s.messageUntil && s.phase !== 'takeoff') label(ctx, s.message, W / 2, 96, 24, '#fff8ec');
  ctx.restore();
}

function drawGauge(ctx, x, y, r, name, paint) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,22,36,0.82)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.5; ctx.stroke();
  paint(ctx, r);
  ctx.fillStyle = '#ffd98a'; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(name, 0, r + 13);
  ctx.restore();
}

function drawTitle(ctx, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,22,36,0.55)'; roundRect(ctx, W / 2 - 330, 92, 660, 104, 18); ctx.fill();
  label(ctx, 'PROPELLER POST', W / 2, 126, 46, '#fff8ec');
  label(ctx, 'SKYLINE COURIER — 12 RINGS · 5 PARCELS · 1 SOFT LANDING', W / 2, 164, 17, '#ffd98a');
  ctx.restore();
}

function drawEndCard(ctx, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,22,36,0.78)'; roundRect(ctx, W / 2 - 300, 118, 600, 168, 20); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, s.finished ? 'MAIL DELIVERED!' : 'DOWN IN THE FIELDS', W / 2, 156, 40, '#fff8ec');
  label(ctx, `SCORE ${s.score} · RINGS ${s.ringsPassed}/12 · MAIL ${s.parcels}/5 · FUEL ${Math.round(s.fuel)}%`, W / 2, 202, 20, '#ffd98a');
  label(ctx, 'Press R to fly the route again', W / 2, 242, 18, '#ffffff');
  ctx.restore();
}
