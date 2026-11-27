// The bush plane: arcade flight model and the chase-view drawing.
// "Myna" — a stubby high-wing island hopper, red and cream, with a
// spinning prop, nav lights and a shadow that keeps the pilot honest
// about height over the ground.

import { FLIGHT, PALETTE } from './config.js';
import { terrainHeight } from './terrain.js';
import { projectPoint, clamp } from './view.js';

export function makePlane() {
  return {
    x: -200, y: 300, z: -1500,
    heading: 0.35, pitch: 0, roll: 0,
    speed: 55, throttle: 0.65,
    fuel: FLIGHT.startFuel,
    flaps: false, gearDown: false,
    verticalSpeed: 0,
    propAngle: 0,
    crashed: false, landed: false,
  };
}

export function resetPlane(plane, spot) {
  const p = makePlane();
  Object.assign(plane, p, spot || {});
}

// One physics step. input: { pitch: -1..1 (up positive), roll: -1..1,
// throttle: -1..1 delta, flaps, brake }. dt in seconds.
export function updateFlight(plane, input, dt) {
  plane.propAngle += dt * (6 + plane.throttle * 40);
  // Throttle: W/S nudge it, mouse wheel not needed.
  plane.throttle = clamp(plane.throttle + input.throttle * dt * 0.7, 0, 1);
  // Pitch and roll ease toward the stick, so the plane feels weighted.
  const pitchTarget = clamp(input.pitch, -1, 1) * FLIGHT.maxPitch;
  const rollTarget = clamp(input.roll, -1, 1) * FLIGHT.maxRoll;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 3.2);
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 3.6);
  // Bank turns the plane; a steeper bank turns faster.
  plane.heading += -plane.roll * FLIGHT.turnRate * dt * clamp(plane.speed / 50, 0.4, 1.2);
  // Speed chases the throttle target; flaps and drag slow it down.
  let target = FLIGHT.minSpeed + plane.throttle * (FLIGHT.cruiseSpeed - FLIGHT.minSpeed);
  // Flaps slow the plane for landing, but never below a safe flying speed.
  if (plane.flaps) target = Math.max(target * 0.85, 18);
  target -= Math.abs(plane.pitch) * 14;
  const accel = plane.speed < target ? 9 : 13;
  plane.speed += clamp(target - plane.speed, -accel * dt, accel * dt);
  if (plane.speed < FLIGHT.minSpeed * 0.75) {
    // Stall: the nose drops on its own until the wing flies again.
    plane.pitch += ( -0.35 - plane.pitch) * Math.min(1, dt * 1.5);
  }
  // Move.
  const fx = Math.sin(plane.heading);
  const fz = Math.cos(plane.heading);
  plane.x += fx * plane.speed * dt;
  plane.z += fz * plane.speed * dt;
  const newY = plane.y + plane.speed * Math.sin(plane.pitch) * FLIGHT.climbFactor * dt;
  plane.verticalSpeed = (newY - plane.y) / Math.max(dt, 1e-6);
  plane.y = newY;
  // Fuel: throttle is the bill.
  const drain = FLIGHT.fuelDrainIdle + (FLIGHT.fuelDrainFull - FLIGHT.fuelDrainIdle) * plane.throttle;
  plane.fuel = Math.max(0, plane.fuel - drain * dt);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.5);
  return plane;
}

export function planeGroundClearance(plane) {
  return plane.y - terrainHeight(plane.x, plane.z);
}

// Chase-view drawing: the plane seen from behind and slightly above,
// banking with roll, bobbing a touch with speed. Drawn with paths so
// it reads as a built aircraft, not a flat icon.
export function drawPlane(ctx, cam, plane, time) {
  const W = cam.width;
  const H = cam.height;
  const cx = W * 0.5;
  const cy = H * 0.56 + Math.sin(time * 1.4) * 1.5;
  const scale = Math.min(W, H) / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.9);
  ctx.scale(scale, scale);
  // Prop blur disc at the nose (top of the drawing, far from camera).
  ctx.save();
  ctx.translate(0, -118);
  ctx.rotate(plane.propAngle);
  ctx.fillStyle = 'rgba(40,40,40,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Wings: high wing, red tips, cream centre.
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath();
  ctx.moveTo(-168, -52); ctx.lineTo(-96, -78); ctx.lineTo(-96, -40); ctx.lineTo(-168, -28);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(168, -52); ctx.lineTo(96, -78); ctx.lineTo(96, -40); ctx.lineTo(168, -28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-96, -78); ctx.lineTo(96, -78); ctx.lineTo(96, -40); ctx.lineTo(-96, -40);
  ctx.closePath(); ctx.fill();
  // Fuselage: cream body, red stripe, cockpit windows.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-26, -118); ctx.quadraticCurveTo(-34, -30, -22, 52);
  ctx.lineTo(22, 52); ctx.quadraticCurveTo(34, -30, 26, -118);
  ctx.quadraticCurveTo(0, -132, -26, -118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.planeRed;
  ctx.fillRect(-27, -18, 54, 9);
  ctx.fillStyle = '#1d2f45';
  ctx.beginPath();
  ctx.moveTo(-20, -96); ctx.lineTo(20, -96); ctx.lineTo(15, -66); ctx.lineTo(-15, -66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(-16, -92); ctx.lineTo(2, -92); ctx.lineTo(0, -70); ctx.lineTo(-13, -70);
  ctx.closePath(); ctx.fill();
  // Tail: horizontal stabiliser and fin, close to the camera.
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath();
  ctx.moveTo(-64, 46); ctx.lineTo(-30, 34); ctx.lineTo(-30, 58); ctx.lineTo(-64, 62);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(64, 46); ctx.lineTo(30, 34); ctx.lineTo(30, 58); ctx.lineTo(64, 62);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-8, 44); ctx.lineTo(8, 44); ctx.lineTo(14, 74); ctx.lineTo(-14, 74);
  ctx.closePath(); ctx.fill();
  // Landing gear, dropped for the final approach.
  if (plane.gearDown) {
    ctx.strokeStyle = '#2c2c2c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 52); ctx.lineTo(-16, 78);
    ctx.moveTo(14, 52); ctx.lineTo(16, 78);
    ctx.stroke();
    ctx.fillStyle = '#1d1d1d';
    ctx.beginPath(); ctx.arc(-16, 82, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(16, 82, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MYNA', 0, 68);
  // Nav lights: red port, green starboard, blinking white tail.
  const blink = (Math.sin(time * 6) > 0) ? 1 : 0.25;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(-170, -40, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#34d17b';
  ctx.beginPath(); ctx.arc(170, -40, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${blink})`;
  ctx.beginPath(); ctx.arc(0, 76, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Soft shadow on the ground below the plane, so height reads at a glance.
export function drawPlaneShadow(ctx, cam, plane) {
  const gy = terrainHeight(plane.x, plane.z);
  const p = projectPoint(cam, plane.x, gy + 1, plane.z);
  if (!p || p.depth < 5) return;
  const clearance = Math.max(0, plane.y - gy);
  const r = clamp(90 - clearance * 0.12, 12, 90) * (cam.focal / Math.max(p.depth, 60)) * 0.06;
  ctx.fillStyle = `rgba(10,20,30,${clamp(0.4 - clearance / 900, 0.06, 0.4)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, Math.max(r, 3), Math.max(r * 0.4, 1.5), 0, 0, Math.PI * 2);
  ctx.fill();
}
