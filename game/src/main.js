// Volcano Run — bootstrap, game loop and screens.
// States: title (attract flight over the island), flying, paused,
// landed, crashed. ?shot=cover|ring|landing|title puts the game in a
// fixed, photogenic state for screenshots.

import { RINGS, RUNWAY } from './config.js';
import { makeCamera } from './view.js';
import { renderTerrain, terrainHeight } from './terrain.js';
import { renderSky } from './sky.js';
import { makePlane, resetPlane, updateFlight, drawPlane, drawPlaneShadow } from './plane.js';
import { drawHud, drawTitleScreen, drawEndScreen, drawPausedScreen } from './hud.js';
import { makeMission, renderRings, checkRingPass, checkGroundContact, objectiveArrow, flashMessage } from './missions.js';
import { makeAudio, ensureAudio, updateAudio, playRingChime, playThud, playCrash, toggleMute } from './audio.js';
import { makeInput, bindInput, readStick } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const plane = makePlane();
const mission = makeMission();
const audio = makeAudio();
const input = makeInput();
bindInput(input, canvas);

let state = 'title';
let time = 0;
let best = 0;
try { best = Number(localStorage.getItem('volcano-run-best') || 0) || 0; } catch { best = 0; }
let attractAngle = 0;
let lastTs = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function startFlight(spot) {
  resetPlane(plane, spot);
  Object.assign(mission, makeMission());
  mission.startedAt = time;
  state = 'flying';
  ensureAudio(audio);
  statusEl.textContent = 'Flying. Fly through the golden rings, then land on Runway 09.';
}

// Fixed, photogenic states for screenshots (?shot=...).
function applyShot() {
  if (!shot) return;
  ensureAudio(audio);
  if (shot === 'title') {
    state = 'title';
    return;
  }
  if (shot === 'cover') {
    // Chase view: sea and coast below, volcano ahead, rings in the sky.
    startFlight({
      x: -900, y: 680, z: -2100, heading: 0.7, pitch: 0.01, roll: 0.06,
      speed: 58, throttle: 0.72, fuel: 78,
    });
    mission.score = 200;
    mission.ringsDone = 2;
    mission.nextRing = 2;
    mission.startedAt = time - 47;
    return;
  }
  if (shot === 'ring') {
    // Threading ring 2 with the volcano rising behind it.
    startFlight({
      x: 0, y: 480, z: -1300, heading: 0.4, pitch: 0.02, roll: 0.1,
      speed: 60, throttle: 0.75, fuel: 64,
    });
    mission.score = 100;
    mission.ringsDone = 1;
    mission.nextRing = 1;
    mission.startedAt = time - 96;
    return;
  }
  if (shot === 'landing') {
    // Final approach: gear down, flaps out, runway ahead, instruments lit.
    startFlight({
      x: -1250, y: 60, z: 850, heading: Math.PI / 2, pitch: -0.04, roll: 0,
      speed: 38, throttle: 0.32, fuel: 31,
    });
    plane.flaps = true;
    plane.gearDown = true;
    mission.score = 800;
    mission.ringsDone = 8;
    mission.nextRing = 8;
    mission.startedAt = time - 218;
    flashMessage(mission, 'Final approach — Runway 09, gentle and slow', 30, time);
    return;
  }
  // Unknown shot: fly normally.
  startFlight();
}

function endFlight(landed) {
  state = landed ? 'landed' : 'crashed';
  if (landed) {
    playThud(audio);
    if (mission.score > best) {
      best = mission.score;
      try { localStorage.setItem('volcano-run-best', String(best)); } catch { /* private mode */ }
    }
    statusEl.textContent = `Landed. Score ${mission.score}.`;
  } else {
    playCrash(audio);
    statusEl.textContent = `Crashed: ${mission.crashReason}`;
  }
}

function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  time += dt;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const stick = readStick(input);
  if (stick.mute) toggleMute(audio);

  if (state === 'title') {
    // Attract mode: slow orbit over the island behind the title card.
    attractAngle += dt * 0.03;
    plane.x = Math.cos(attractAngle) * 1500;
    plane.z = Math.sin(attractAngle) * 1500;
    plane.y = 480;
    plane.heading = -attractAngle;
    plane.speed = 55;
    plane.throttle = 0.5;
    plane.pitch = 0;
    plane.roll = 0.12;
    if (stick.start) startFlight();
  } else if (state === 'flying') {
    if (stick.pause) {
      state = 'paused';
    } else {
      mission.elapsed = time - mission.startedAt;
      updateFlight(plane, stick, dt);
      if (checkRingPass(mission, plane, time)) playRingChime(audio);
      const contact = checkGroundContact(mission, plane, time);
      if (contact === 'landed') endFlight(true);
      else if (contact === 'crashed') endFlight(false);
      if (plane.fuel <= 0 && plane.speed < 24) {
        mission.crashed = true;
        mission.crashReason = 'Out of fuel and stalled — the island keeps the plane';
        endFlight(false);
      }
    }
  } else if (state === 'paused') {
    if (stick.pause || stick.start) state = 'flying';
  } else if (state === 'landed' || state === 'crashed') {
    if (stick.restart) startFlight();
  }
  if (stick.restart && state !== 'flying') startFlight();

  // Render.
  const cam = makeCamera(plane, W, H);
  renderTerrain(ctx, cam, plane, time);
  renderSky(ctx, cam, time);
  drawPlaneShadow(ctx, cam, plane);
  if (state !== 'title') renderRings(ctx, cam, mission, time);
  drawPlane(ctx, cam, plane, time);
  if (state === 'flying' || state === 'paused') {
    const arrow = objectiveArrow(cam, mission, plane);
    drawHud(ctx, cam, plane, mission, time, arrow);
  }
  if (state === 'title') drawTitleScreen(ctx, W, H, best);
  if (state === 'paused') drawPausedScreen(ctx, W, H);
  if (state === 'landed' || state === 'crashed') drawEndScreen(ctx, W, H, mission, best);
  updateAudio(audio, plane, state === 'flying');
}

applyShot();
requestAnimationFrame(frame);
