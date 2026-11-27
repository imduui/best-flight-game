// Volcano Run — tuning, world layout and mission data.
// One original island, one original bush plane, one original mission:
// thread golden rings around a smoking volcano, then put the plane
// down on a short coastal runway before the fuel runs out.

// World units are metres. Y is up, sea level is 0.
export const WORLD = {
  islandRadius: 2600,
  volcanoX: 350,
  volcanoZ: -450,
  volcanoHeight: 395,
  seaLevel: 0,
};

// The coastal runway: flat, east-west, on the south-west shore.
export const RUNWAY = {
  x: -750,          // centre
  z: 850,
  heading: Math.PI / 2, // runway 09/27, east-west
  length: 900,
  width: 42,
  elevation: 25,
};

// Golden rings, flown in order. Each sits ~90-110 m above the ground
// beneath it, so the course climbs gently around the volcano instead
// of asking for a maximum-performance climb.
export const RINGS = [
  { x: -150, y: 300, z: -1250, r: 16 },
  { x: 150,  y: 500, z: -900,  r: 16 },
  { x: 900,  y: 470, z: -200,  r: 16 },
  { x: 500,  y: 430, z: 150,   r: 16 },
  { x: 60,   y: 280, z: 620,   r: 16 },
  { x: -420, y: 280, z: 350,   r: 16 },
  { x: -900, y: 240, z: 500,   r: 16 },
  { x: -1700, y: 180, z: 850,  r: 16 },
];

// Villages: little roof-coloured patches the terrain painter uses.
export const VILLAGES = [
  { x: -350, z: 620, r: 120 },
  { x: 480, z: 700, r: 100 },
  { x: 900, z: -150, r: 90 },
  { x: -1100, z: -300, r: 110 },
  { x: -620, z: 950, r: 130 },
];

// Flight tuning (arcade, forgiving, but throttle and bank discipline pay).
export const FLIGHT = {
  minSpeed: 20,        // m/s, below this the wing stops flying
  cruiseSpeed: 62,     // m/s at full throttle, clean
  maxPitch: 0.5,       // radians
  maxRoll: 0.9,        // radians
  turnRate: 0.55,      // heading change per second at full bank
  climbFactor: 1.0,
  fuelDrainFull: 0.6,  // fuel units per second at full throttle
  fuelDrainIdle: 0.2,
  startFuel: 130,
  landingSpeedMax: 46,
  landingSinkMax: 4.5,
};

// Palette: one warm tropical style for sky, sea, land and paint.
export const PALETTE = {
  skyTop: '#2f6fb8',
  skyMid: '#7fb2dd',
  skyLow: '#cfe6f2',
  seaDeep: '#14557e',
  seaShallow: '#2e8fa8',
  sand: '#e3cf9a',
  grassLight: '#7fae4e',
  grassDark: '#4f7d33',
  terraceA: '#8fbf5a',
  terraceB: '#5d9040',
  rock: '#8a7f74',
  ash: '#5d5650',
  jungle: '#2f6b2f',
  roof: '#c96f3f',
  runway: '#3a3f45',
  ringGold: '#ffc93c',
  planeRed: '#c93a2e',
  planeCream: '#f2ead8',
  hudAmber: '#ffb347',
  hudGreen: '#7ee787',
};
