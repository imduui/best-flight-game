// Chase camera and perspective projection for the island renderer.
// The camera sits behind and above the plane, looks along the plane's
// heading with a slight downward tilt, and never rolls: the horizon
// stays level while the plane sprite banks, so the camera never fights
// the pilot.

export function makeCamera(plane, width, height) {
  const heading = plane.heading;
  const forwardX = Math.sin(heading);
  const forwardZ = Math.cos(heading);
  const rightX = Math.cos(heading);
  const rightZ = -Math.sin(heading);
  // Chase offset: 17 m behind, 5.5 m above the plane, eased by pitch.
  const back = 17;
  const up = 5.5 - plane.pitch * 6;
  const camX = plane.x - forwardX * back;
  const camY = plane.y + up;
  const camZ = plane.z - forwardZ * back;
  // Look a little ahead of the plane and slightly down.
  const lookX = plane.x + forwardX * 60;
  const lookY = plane.y - 6 + plane.pitch * 30;
  const lookZ = plane.z + forwardZ * 60;
  const dx = lookX - camX;
  const dy = lookY - camY;
  const dz = lookZ - camZ;
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  const focal = (height * 0.5) / Math.tan((62 * Math.PI) / 360);
  return {
    x: camX, y: camY, z: camZ,
    forwardX, forwardZ, rightX, rightZ,
    pitch, focal,
    cx: width / 2, cy: height / 2,
    width, height,
  };
}

// Project a world point to screen space. Returns null behind the camera.
export function projectPoint(cam, wx, wy, wz) {
  const vx = wx - cam.x;
  const vy = wy - cam.y;
  const vz = wz - cam.z;
  const xCam = vx * cam.rightX + vz * cam.rightZ;
  const yCam = vy;
  const zCam = vx * cam.forwardX + vz * cam.forwardZ;
  // Tilt by camera pitch (rotate around the right axis).
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const yTilt = yCam * cp - zCam * sp;
  const zTilt = yCam * sp + zCam * cp;
  if (zTilt < 2) return null;
  return {
    x: cam.cx + (cam.focal * xCam) / zTilt,
    y: cam.cy - (cam.focal * yTilt) / zTilt,
    depth: zTilt,
  };
}

// Blend two colours by t (0 = a, 1 = b). Accepts '#rrggbb' or the
// 'rgb(r,g,b)' this function itself returns, so colours can be mixed
// in several passes (slope shade, then distance fog) without NaNs.
function parseColour(c) {
  if (c[0] === '#') {
    return [
      parseInt(c.slice(1, 3), 16),
      parseInt(c.slice(3, 5), 16),
      parseInt(c.slice(5, 7), 16),
    ];
  }
  const m = c.match(/rgb\((\d+),(\d+),(\d+)\)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
}

export function mixColour(a, b, t) {
  const [ar, ag, ab] = parseColour(a);
  const [br, bg, bb] = parseColour(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

// Cheap deterministic hash-noise for terrain variation, -1..1.
export function hashNoise(x, z) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

export function smoothNoise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hashNoise(xi, zi);
  const b = hashNoise(xi + 1, zi);
  const c = hashNoise(xi, zi + 1);
  const d = hashNoise(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
