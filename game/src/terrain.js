// The island: height, colour and the painter's mesh that draws it.
// One island, one smoking volcano, terraced slopes, beaches, jungle,
// villages and a flat coastal runway — all from one deterministic
// height function, so every flight sees the same recognisable place.

import { WORLD, RUNWAY, VILLAGES, PALETTE } from './config.js';
import { projectPoint, mixColour, smoothNoise, clamp, lerp } from './view.js';

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Distance from the runway rectangle (0 inside it).
function runwayDistance(x, z) {
  const dx = Math.abs(x - RUNWAY.x) - RUNWAY.length / 2;
  const dz = Math.abs(z - RUNWAY.z) - RUNWAY.width / 2;
  if (dx <= 0 && dz <= 0) return 0;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
}

export function terrainHeight(x, z) {
  const d = Math.hypot(x, z);
  // Island base: sea at the rim, rolling hills inland.
  const island = smoothstep(WORLD.islandRadius, WORLD.islandRadius * 0.42, d);
  let h = island * 130;
  h += island * 34 * smoothNoise(x * 0.0016, z * 0.0016);
  h += island * 16 * smoothNoise(x * 0.005, z * 0.005);
  // The volcano: a steep cone with a crater dip on top.
  const vd = Math.hypot(x - WORLD.volcanoX, z - WORLD.volcanoZ);
  h += 320 * Math.exp(-(vd * vd) / (2 * 400 * 400));
  h -= 55 * Math.exp(-(vd * vd) / (2 * 120 * 120));
  // Flatten the runway shelf so the strip sits level on the shore.
  const rd = runwayDistance(x, z);
  const flat = smoothstep(90, 10, rd);
  h = lerp(h, RUNWAY.elevation, flat);
  // Coastal plain: a flat approach corridor west of the runway, down
  // to the shore, so a low final approach over the sea is possible.
  // Flat at 16 m all the way from the shore to the threshold; the
  // blend is across the corridor (north-south), never along it, so no
  // hill sits on the approach path.
  const west = smoothstep(-1000, -1100, x);
  const across = smoothstep(240, 90, Math.abs(z - RUNWAY.z));
  const inland = smoothstep(WORLD.islandRadius - 60, WORLD.islandRadius - 260, d);
  const corridor = west * across * inland;
  if (corridor > 0 && h > 16) h = lerp(h, 16, corridor);
  return h;
}

function isOnRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.length / 2 &&
    Math.abs(z - RUNWAY.z) <= RUNWAY.width / 2;
}

// Colour of the ground at (x, z) for a vertex of height h.
export function terrainColour(x, z, h) {
  if (h <= 1.5) {
    // Sea: deep blue offshore, turquoise in the shallows.
    const shimmer = 0.5 + 0.5 * smoothNoise(x * 0.02, z * 0.02);
    return mixColour(PALETTE.seaDeep, PALETTE.seaShallow, clamp(0.35 + shimmer * 0.3, 0, 1));
  }
  if (isOnRunway(x, z)) {
    // Asphalt with a pale centreline and white threshold bars.
    const along = Math.abs(x - RUNWAY.x);
    const across = Math.abs(z - RUNWAY.z);
    if (across < 1.2 && (Math.floor(along / 22) % 2 === 0)) return '#e8e8e2';
    if (along > RUNWAY.length / 2 - 28 && across < RUNWAY.width / 2 - 4) return '#e8e8e2';
    return PALETTE.runway;
  }
  if (h < 4) return PALETTE.sand;
  const vd = Math.hypot(x - WORLD.volcanoX, z - WORLD.volcanoZ);
  // Volcano rock and ash near the crater; the cone stays green low down.
  if (vd < 150) return mixColour(PALETTE.ash, PALETTE.rock, clamp(vd / 150, 0, 1));
  if (h > 340) return PALETTE.rock;
  if (h > 280) return mixColour(PALETTE.grassDark, PALETTE.rock, (h - 280) / 60);
  // Rice terraces: stepped bands on the volcano's south slope.
  const southSlope = z > WORLD.volcanoZ - 100 && vd < 900;
  if (southSlope && h > 90 && h < 300) {
    const band = Math.floor(h / 16) % 2 === 0 ? PALETTE.terraceA : PALETTE.terraceB;
    return mixColour(band, PALETTE.grassDark, 0.25);
  }
  // Villages: warm roof patches.
  for (const v of VILLAGES) {
    const dd = Math.hypot(x - v.x, z - v.z);
    if (dd < v.r) {
      const n = smoothNoise(x * 0.05, z * 0.05);
      if (n > 0.25) return PALETTE.roof;
      if (n > -0.1) return '#d8b98a';
    }
  }
  // Jungle and grass, mottled by noise.
  const n = smoothNoise(x * 0.004, z * 0.004);
  const base = mixColour(PALETTE.grassDark, PALETTE.grassLight, clamp(0.5 + n * 0.6, 0, 1));
  return mixColour(base, PALETTE.jungle, clamp(0.25 + n * 0.2, 0, 1));
}

// Depth rows: near detail, far reach, log-spaced.
const ROW_DEPTHS = [0, 18, 40, 70, 110, 165, 240, 340, 470, 640, 860, 1140, 1480, 1900, 2400, 3000];
const COLS = 26;

export function renderTerrain(ctx, cam, plane, time) {
  const W = cam.width;
  const H = cam.height;
  const horizonY = cam.cy + cam.focal * Math.tan(cam.pitch);
  // Sky-to-sea backdrop, its boundary on the true horizon, so the mesh
  // never leaves a hole at the edges.
  const hf = Math.max(0.05, Math.min(0.95, horizonY / H));
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(Math.max(0, hf * 0.7), PALETTE.skyMid);
  grad.addColorStop(Math.max(0, hf * 0.97), PALETTE.skyLow);
  grad.addColorStop(Math.min(1, hf + 0.01), PALETTE.seaShallow);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Painter's mesh: far rows first, near rows last.
  const rows = ROW_DEPTHS.length;
  const pts = [];
  for (let r = 0; r < rows; r++) {
    const d = ROW_DEPTHS[r];
    const half = d * 0.85 + 70;
    const row = [];
    for (let c = 0; c <= COLS; c++) {
      const lat = -half + (2 * half * c) / COLS;
      const wx = cam.x + cam.forwardX * d + cam.rightX * lat;
      const wz = cam.z + cam.forwardZ * d + cam.rightZ * lat;
      const wy = terrainHeight(wx, wz);
      row.push({ p: projectPoint(cam, wx, wy, wz), h: wy, x: wx, z: wz });
    }
    pts.push(row);
  }
  for (let r = rows - 1; r > 0; r--) {
    const dMid = (ROW_DEPTHS[r] + ROW_DEPTHS[r - 1]) / 2;
    const fog = clamp(dMid / 2600, 0, 0.85);
    for (let c = 0; c < COLS; c++) {
      const a = pts[r - 1][c];
      const b = pts[r - 1][c + 1];
      const cc = pts[r][c + 1];
      const dd = pts[r][c];
      if (!a.p || !b.p || !cc.p || !dd.p) continue;
      const hAvg = (a.h + b.h + cc.h + dd.h) / 4;
      const xAvg = (a.x + b.x + cc.x + dd.x) / 4;
      const zAvg = (a.z + b.z + cc.z + dd.z) / 4;
      let col = terrainColour(xAvg, zAvg, hAvg);
      // Slope shading: darker where the ground falls away to the left.
      const slope = clamp((b.h - a.h) / 18, -0.35, 0.35);
      if (slope !== 0) {
        col = mixColour(col, slope > 0 ? '#ffffff' : '#000000', Math.abs(slope) * 0.5);
      }
      if (fog > 0) col = mixColour(col, PALETTE.skyLow, fog);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(cc.p.x, cc.p.y);
      ctx.lineTo(dd.p.x, dd.p.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Volcano smoke: soft grey puffs drifting over the crater.
  const craterTop = terrainHeight(WORLD.volcanoX, WORLD.volcanoZ) + 30;
  for (let i = 0; i < 5; i++) {
    const t = (time * 0.05 + i * 0.2) % 1;
    const sx = WORLD.volcanoX + Math.sin(i * 2.1 + time * 0.1) * 26 + t * 60;
    const sy = craterTop + t * 170;
    const sz = WORLD.volcanoZ + Math.cos(i * 1.7) * 20 - t * 30;
    const p = projectPoint(cam, sx, sy, sz);
    if (!p || p.depth < 10) continue;
    const rad = (14 + t * 46) * (cam.focal / p.depth) * 0.06;
    ctx.fillStyle = `rgba(235,235,230,${0.5 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(rad, 2), 0, Math.PI * 2);
    ctx.fill();
  }
  return horizonY;
}
