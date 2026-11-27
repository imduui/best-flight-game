// The mission: thread the golden rings in order, then land on the
// coastal runway before the fuel runs out. Rings, landing checks,
// scoring and the messages the pilot flies by.

import { RINGS, RUNWAY, FLIGHT } from './config.js';
import { terrainHeight } from './terrain.js';
import { projectPoint, clamp } from './view.js';

export function makeMission() {
  return {
    nextRing: 0,
    ringsDone: 0,
    score: 0,
    startedAt: 0,
    elapsed: 0,
    landed: false,
    crashed: false,
    crashReason: '',
    message: 'Fly through the golden rings, then land on Runway 09',
    messageUntil: 0,
    ringFlashUntil: 0,
  };
}

export function flashMessage(mission, text, seconds, now) {
  mission.message = text;
  mission.messageUntil = now + seconds;
}

// Draw the rings: gold hoops standing in the sky, the next one lit
// with a beacon column so the pilot always knows where to go.
export function renderRings(ctx, cam, mission, time) {
  for (let i = 0; i < RINGS.length; i++) {
    const ring = RINGS[i];
    const done = i < mission.nextRing;
    const isNext = i === mission.nextRing;
    if (done) continue;
    // Beacon column for the next ring.
    if (isNext) {
      const base = projectPoint(cam, ring.x, ring.y - ring.r, ring.z);
      const top = projectPoint(cam, ring.x, ring.y + 260, ring.z);
      if (base && top && base.depth > 5) {
        const g = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
        g.addColorStop(0, 'rgba(255,201,60,0.55)');
        g.addColorStop(1, 'rgba(255,201,60,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
      }
    }
    const pts = [];
    for (let k = 0; k <= 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      // Hoop faces the island centre so it reads from any approach.
      const px = ring.x + Math.cos(a) * ring.r;
      const py = ring.y + Math.sin(a) * ring.r;
      const pz = ring.z;
      pts.push(projectPoint(cam, px, py, pz));
    }
    if (pts.some((p) => !p)) continue;
    const pulse = isNext ? 1 + 0.18 * Math.sin(time * 5) : 1;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isNext ? '#ffc93c' : 'rgba(255,201,60,0.55)';
    ctx.lineWidth = (isNext ? 7 : 4) * pulse;
    ctx.shadowColor = '#ffc93c';
    ctx.shadowBlur = isNext ? 18 : 0;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// Did the plane just fly through the next ring?
export function checkRingPass(mission, plane, now) {
  if (mission.nextRing >= RINGS.length) return false;
  const ring = RINGS[mission.nextRing];
  const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
  if (d < ring.r + 2) {
    mission.nextRing += 1;
    mission.ringsDone += 1;
    mission.score += 100;
    mission.ringFlashUntil = now + 1.2;
    if (mission.nextRing >= RINGS.length) {
      flashMessage(mission, 'All rings clear! Land on Runway 09 — wheels down, gentle sink', 6, now);
    } else {
      flashMessage(mission, `Ring ${mission.ringsDone} of ${RINGS.length} — +100`, 2, now);
    }
    return true;
  }
  return false;
}

// Landing, crash and water checks. Returns 'landed' | 'crashed' | null.
export function checkGroundContact(mission, plane, now) {
  const ground = terrainHeight(plane.x, plane.z);
  const clearance = plane.y - ground;
  if (clearance > 2.5) return null;
  const overRunway =
    Math.abs(plane.x - RUNWAY.x) <= RUNWAY.length / 2 &&
    Math.abs(plane.z - RUNWAY.z) <= RUNWAY.width / 2;
  // The strip is 09/27: either direction along it is a fair landing.
  const diffTo = (target) => {
    const d = ((plane.heading - target + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return Math.abs(d);
  };
  const headingErr = Math.min(diffTo(RUNWAY.heading), diffTo(RUNWAY.heading + Math.PI));
  const gentle =
    Math.abs(plane.verticalSpeed) <= FLIGHT.landingSinkMax &&
    plane.speed <= FLIGHT.landingSpeedMax &&
    headingErr < 0.35 &&
    Math.abs(plane.roll) < 0.25;
  if (overRunway && gentle) {
    mission.landed = true;
    const fuelBonus = Math.round(plane.fuel * 5);
    const timeBonus = Math.max(0, Math.round(600 - mission.elapsed * 2));
    mission.score += 500 + fuelBonus + timeBonus;
    flashMessage(mission, `Landed! +500, fuel bonus +${fuelBonus}, time bonus +${timeBonus}`, 8, now);
    return 'landed';
  }
  mission.crashed = true;
  if (ground <= 1.5) {
    mission.crashReason = 'Ditched in the sea — the Myna is not a boat';
  } else if (!overRunway) {
    mission.crashReason = 'Crashed into the island — mind the volcano';
  } else if (Math.abs(plane.verticalSpeed) > FLIGHT.landingSinkMax) {
    mission.crashReason = 'Too hard on the runway — flare before touchdown';
  } else if (plane.speed > FLIGHT.landingSpeedMax) {
    mission.crashReason = 'Too fast for the strip — throttle back and use flaps';
  } else {
    mission.crashReason = 'Lined up wrong — the runway runs east-west';
  }
  return 'crashed';
}

// Screen-space arrow to the next objective (ring or runway).
export function objectiveArrow(cam, mission, plane) {
  let target;
  if (mission.nextRing < RINGS.length) {
    target = RINGS[mission.nextRing];
  } else {
    target = { x: RUNWAY.x, y: RUNWAY.elevation + 10, z: RUNWAY.z };
  }
  const p = projectPoint(cam, target.x, target.y, target.z);
  const W = cam.width;
  const H = cam.height;
  const dist = Math.hypot(target.x - plane.x, target.y - plane.y, target.z - plane.z);
  if (p && p.x > 60 && p.x < W - 60 && p.y > 90 && p.y < H - 160) {
    return { x: p.x, y: p.y, dist, onScreen: true };
  }
  // Off-screen: clamp to the edge, pointing outward.
  let x = p ? p.x : W / 2;
  let y = p ? p.y : H / 2;
  if (!p || p.depth < 0) { x = W / 2; y = 60; }
  const cx = W / 2;
  const cy = H / 2;
  const ang = Math.atan2(y - cy, x - cx);
  const ex = cx + Math.cos(ang) * (W / 2 - 70);
  const ey = cy + Math.sin(ang) * (H / 2 - 130);
  return { x: clamp(ex, 40, W - 40), y: clamp(ey, 80, H - 150), dist, onScreen: false, angle: ang };
}
