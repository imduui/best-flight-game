// Sky: sun, drifting clouds and the haze that sells the altitude.
// Clouds are billboards in world space, so they parallax correctly
// as the plane banks and turns.

import { projectPoint } from './view.js';

const CLOUDS = [];
for (let i = 0; i < 26; i++) {
  const a = (i / 26) * Math.PI * 2 + (i % 5) * 0.35;
  const r = 700 + (i * 137) % 1900;
  CLOUDS.push({
    x: Math.cos(a) * r,
    z: Math.sin(a) * r,
    y: 520 + ((i * 89) % 260),
    s: 90 + ((i * 53) % 130),
    speed: 1.5 + (i % 4),
  });
}

export function renderSky(ctx, cam, time) {
  // Sun: fixed in the west so the light always reads the same way.
  const sun = projectPoint(cam, cam.x - 2600, cam.y + 900, cam.z - 800);
  if (sun && sun.depth > 0) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 180);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,220,150,0.55)');
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // Clouds, far to near.
  const sorted = CLOUDS.map((c) => {
    const wx = ((c.x + time * c.speed + 3000) % 6000) - 3000;
    const p = projectPoint(cam, wx, c.y, c.z);
    return { c, p };
  }).filter((o) => o.p && o.p.depth > 20).sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of sorted) {
    const scale = cam.focal / p.depth;
    const w = c.s * scale;
    const h = w * 0.36;
    const alpha = Math.max(0, Math.min(0.85, 1 - p.depth / 3200));
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    for (const [ox, oy, ow] of [[-0.5, 0, 0.55], [0, -0.28, 0.5], [0.42, 0.02, 0.5], [0.1, 0.08, 0.7]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * h, ow * w, h * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
