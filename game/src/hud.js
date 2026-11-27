// The HUD and the lit instrument panel: altitude, speed and heading
// always on screen, a compass tape, an attitude indicator, altimeter
// and airspeed dials, fuel and throttle — plus the mission line,
// warnings and the arrow to the next objective.

import { PALETTE } from './config.js';
import { clamp } from './view.js';

const KNOTS = 1.94384;
const FEET = 3.28084;

function headingLabel(deg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

function drawCompassTape(ctx, W, headingDeg) {
  const cx = W / 2;
  const y = 34;
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,32,0.55)';
  ctx.beginPath();
  ctx.roundRect(cx - 190, 12, 380, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(cx - 190, 12, 380, 46);
  ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round(headingDeg + d);
    const x = cx + d * 3.1;
    const norm = ((deg % 360) + 360) % 360;
    const isCard = norm % 45 === 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x, y + (isCard ? -2 : 4));
    ctx.stroke();
    if (isCard) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(headingLabel(norm), x, y - 6);
    }
  }
  ctx.restore();
  // Centre marker: current heading in degrees.
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.moveTo(cx - 8, 12);
  ctx.lineTo(cx + 8, 12);
  ctx.lineTo(cx, 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(headingDeg)).padStart(3, '0') + '°', cx, 52);
}

function drawBigReadout(ctx, x, y, label, value, unit, align) {
  ctx.textAlign = align || 'left';
  ctx.fillStyle = 'rgba(8,18,32,0.55)';
  const w = 150;
  ctx.beginPath();
  ctx.roundRect(align === 'right' ? x - w : x, y, w, 62, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  const tx = align === 'right' ? x - 12 : x + 12;
  ctx.fillText(value, tx, y + 34);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${label}  ${unit}`, tx, y + 52);
}

function drawGauge(ctx, x, y, r, label, drawFace) {
  ctx.save();
  ctx.translate(x, y);
  // Lit dial: warm backlight, dark face, bright rim.
  const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  g.addColorStop(0, '#2c3e55');
  g.addColorStop(1, '#101c2b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8b98a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, -r + 13);
  drawFace(ctx, r);
  ctx.restore();
}

function drawAttitude(ctx, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(-plane.roll);
  const dy = clamp(plane.pitch * r * 1.6, -r, r);
  ctx.fillStyle = '#5aa3d8';
  ctx.fillRect(-r, -r + dy, r * 2, r);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-r, dy, r * 2, r);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, dy);
  ctx.lineTo(r, dy);
  ctx.stroke();
  ctx.restore();
  // Fixed wings marker.
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r + 8, 0);
  ctx.lineTo(-8, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(r - 8, 0);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAltimeter(ctx, r, plane) {
  const alt = plane.y * FEET;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8));
    ctx.lineTo(Math.cos(a) * (r - 14), Math.sin(a) * (r - 14));
    ctx.stroke();
  }
  const a = -Math.PI / 2 + ((alt % 1000) / 1000) * Math.PI * 2;
  ctx.strokeStyle = PALETTE.hudGreen;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(a) * (r - 16), Math.sin(a) * (r - 16));
  ctx.stroke();
  // Digital readout window over the needle hub.
  ctx.fillStyle = '#0a1420';
  ctx.beginPath();
  ctx.roundRect(-19, -8, 38, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(alt / 10) * 10), 0, 4);
}

function drawAirspeed(ctx, r, plane) {
  const kt = plane.speed * KNOTS;
  const a = -Math.PI / 2 + clamp(kt / 160, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = kt < 45 ? '#ff5a4e' : PALETTE.hudGreen;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(a) * (r - 16), Math.sin(a) * (r - 16));
  ctx.stroke();
  ctx.strokeStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(0, 0, r - 10, -Math.PI / 2, -Math.PI / 2 + (45 / 160) * Math.PI * 1.5);
  ctx.stroke();
  // Digital readout window over the needle hub.
  ctx.fillStyle = '#0a1420';
  ctx.beginPath();
  ctx.roundRect(-16, -8, 32, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(kt)), 0, 4);
}

function drawFuelThrottle(ctx, x, y, w, plane) {
  ctx.fillStyle = 'rgba(8,18,32,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', x + 10, y + 16);
  ctx.fillText('THR', x + 10, y + 38);
  const fuelW = (w - 64) * clamp(plane.fuel / 100, 0, 1);
  ctx.fillStyle = plane.fuel < 20 ? '#ff5a4e' : PALETTE.hudGreen;
  ctx.beginPath();
  ctx.roundRect(x + 52, y + 7, Math.max(fuelW, 2), 11, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.roundRect(x + 52, y + 29, (w - 64) * plane.throttle, 11, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(plane.fuel)}%`, x + w - 8, y + 16);
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, x + w - 8, y + 38);
}

export function drawHud(ctx, cam, plane, mission, now, arrow) {
  const W = cam.width;
  const H = cam.height;
  const headingDeg = ((plane.heading * 180) / Math.PI % 360 + 360) % 360;
  drawCompassTape(ctx, W, headingDeg);
  drawBigReadout(ctx, 16, 12, 'AIRSPEED', String(Math.round(plane.speed * KNOTS)), 'KTS', 'left');
  drawBigReadout(ctx, W - 16, 12, 'ALTITUDE', String(Math.round(plane.y * FEET)), 'FT', 'right');
  const vs = plane.verticalSpeed * FEET * 60;
  ctx.fillStyle = vs > 100 ? PALETTE.hudGreen : vs < -100 ? '#ff5a4e' : '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${vs >= 0 ? '+' : ''}${Math.round(vs)} FT/MIN`, W - 28, 92);

  // Mission line, centre under the compass.
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(8,18,32,0.55)';
  const msg = now < mission.messageUntil ? mission.message : missionMessage(mission);
  const mw = ctx.measureText(msg).width + 28;
  ctx.beginPath();
  ctx.roundRect(W / 2 - mw / 2, 66, mw, 30, 9);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(msg, W / 2, 86);
  // Ring counter and score.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`RINGS ${mission.ringsDone}/${8}    SCORE ${mission.score}    ${formatTime(mission.elapsed)}`, W / 2, 116);

  // Warnings.
  const warnings = [];
  if (plane.speed < 24) warnings.push('STALL — NOSE DOWN, FULL THROTTLE');
  if (plane.fuel < 20 && plane.fuel > 0) warnings.push('LOW FUEL — LAND SOON');
  if (plane.fuel <= 0) warnings.push('OUT OF FUEL — GLIDING');
  if (warnings.length && Math.floor(now * 2) % 2 === 0) {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(warnings[0], W / 2, H - 150);
  }

  // Objective arrow — skipped when it would sit on the plane sprite
  // itself (the target is dead ahead and obvious from the cockpit).
  const onPlane = arrow.onScreen &&
    Math.abs(arrow.x - W / 2) < 130 && Math.abs(arrow.y - H * 0.56) < 130;
  if (arrow && !onPlane) {
    ctx.save();
    ctx.translate(arrow.x, arrow.y);
    if (!arrow.onScreen) ctx.rotate(arrow.angle);
    ctx.fillStyle = 'rgba(255,201,60,0.95)';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(12, 8);
    ctx.lineTo(0, 3);
    ctx.lineTo(-12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    if (arrow.onScreen) {
      // Label beside the arrow, never over the plane at screen centre.
      ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(arrow.dist)} m`, arrow.x + 18, arrow.y + 4);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(arrow.dist)} m`, arrow.x, arrow.y + 30);
    }
  }

  // Instrument panel, bottom centre: attitude, altimeter, airspeed,
  // fuel and throttle — lit, as flown.
  const panelY = H - 64;
  const panelW = 470;
  ctx.fillStyle = 'rgba(10,20,34,0.72)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - panelW / 2, panelY - 8, panelW, 76, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,185,138,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawGauge(ctx, W / 2 - 178, panelY + 30, 30, 'ATT', (c, r) => drawAttitude(c, r, plane));
  drawGauge(ctx, W / 2 - 108, panelY + 30, 30, 'ALT', (c, r) => drawAltimeter(c, r, plane));
  drawGauge(ctx, W / 2 - 38, panelY + 30, 30, 'SPD', (c, r) => drawAirspeed(c, r, plane));
  drawFuelThrottle(ctx, W / 2 + 8, panelY + 6, 210, plane);
}

function missionMessage(mission) {
  if (mission.nextRing < 8) return `Fly through ring ${mission.nextRing + 1} of 8, then land on Runway 09`;
  return 'All rings clear — land on Runway 09, gentle and slow';
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function overlayPanel(ctx, W, H, lines, accent, yShift, dim) {
  ctx.fillStyle = `rgba(6,14,26,${dim === undefined ? 0.62 : dim})`;
  ctx.fillRect(0, 0, W, H);
  const bw = 620;
  const bh = 90 + lines.length * 30;
  const top = H / 2 - bh / 2 + (yShift || 0);
  ctx.fillStyle = 'rgba(10,22,38,0.92)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - bw / 2, top, bw, bh, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  let y = top + 44;
  for (const [text, size, colour] of lines) {
    ctx.fillStyle = colour;
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    ctx.fillText(text, W / 2, y);
    y += size + 16;
  }
}

export function drawTitleScreen(ctx, W, H, best) {
  overlayPanel(ctx, W, H, [
    ['VOLCANO RUN', 44, '#ffc93c'],
    ['Island bush flight — rings over the volcano, land on Runway 09', 17, '#ffffff'],
    ['↑ ↓ pitch   ← → bank   W / S throttle   SPACE flaps   P pause   M mute', 15, '#cfe6f2'],
    ['Mouse steers too. Click or press Enter to fly.', 15, '#ffe9a8'],
    [best > 0 ? `Best score: ${best}` : 'First flight — good luck, pilot', 15, '#7ee787'],
  ], '#ffc93c', -120, 0.45);
}

export function drawEndScreen(ctx, W, H, mission, best) {
  if (mission.landed) {
    overlayPanel(ctx, W, H, [
      ['LANDED — WELCOME TO THE ISLAND', 30, '#7ee787'],
      [`Score ${mission.score}   •   Rings ${mission.ringsDone}/8   •   Time ${formatTime(mission.elapsed)}`, 17, '#ffffff'],
      [`Best score: ${Math.max(best, mission.score)}`, 15, '#ffe9a8'],
      ['Press R to fly again', 15, '#cfe6f2'],
    ], '#7ee787');
  } else {
    overlayPanel(ctx, W, H, [
      ['CRASHED', 40, '#ff5a4e'],
      [mission.crashReason || 'The Myna came down hard', 17, '#ffffff'],
      [`Score ${mission.score}   •   Rings ${mission.ringsDone}/8`, 15, '#ffe9a8'],
      ['Press R to fly again', 15, '#cfe6f2'],
    ], '#ff5a4e');
  }
}

export function drawPausedScreen(ctx, W, H) {
  overlayPanel(ctx, W, H, [
    ['PAUSED', 36, '#ffc93c'],
    ['Press P to keep flying', 16, '#ffffff'],
  ], '#ffc93c');
}
