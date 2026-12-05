// Starfall Survey — every number that tunes the game lives here, so the rules
// can be read (and balanced) in one place. No other file hard-codes a rule.

export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 4200, height: 2800 };

// Ship: how it flies, what it costs, what breaks it.
export const SHIP = {
  radius: 13,
  accel: 260,          // px/s^2 while thrusting
  maxSpeed: 340,       // px/s
  drag: 0.35,          // 1/s of velocity lost to space drag
  turnRate: 4.6,       // rad/s when steering with A/D (kept for feel; mouse nav is the main control)
  fuelMax: 100,
  fuelBurn: 3.2,       // fuel per second of thrust
  fuelIdle: 0.15,      // fuel per second just keeping systems alive
  hullMax: 100,
  collisionDamage: 14, // hull lost per hard asteroid hit
  collisionCooldown: 0.9, // seconds between damage ticks
  scanRange: 150,      // px: how close you must be to scan a planet
  mineRange: 120,      // px: how close you must be to mine an asteroid
  refuelRate: 26,      // fuel per second docked at Helios Station
  repairRate: 14,      // hull per second docked at Helios Station
  dockRange: 130,      // px: how close you must be to dock
};

// Scanning: how long a scan takes, what it is worth.
export const SCAN = {
  seconds: 3.2,        // seconds of steady range to finish a planet scan
  dataPerPlanet: 12,   // survey data points per finished scan
  anomalyData: 25,     // survey data for reaching the Anomaly
};

// Mining: what an asteroid gives, how fast.
export const MINE = {
  seconds: 1.6,        // seconds of mining to crack one asteroid
  yields: { he3: 6, titanium: 5, crystal: 2 },
};

// The star system: six planets worth reaching, each with its own look,
// resources and story. Orbit radius is from the system centre.
export const PLANETS = [
  {
    id: 'aurelia', name: 'AURELIA', orbit: 420, size: 46, angle: 0.6,
    color: '#e8b34b', dark: '#8a5f1d', atmosphere: 'rgba(232,179,75,0.35)',
    ring: false, resources: { he3: 14, titanium: 4, crystal: 0 },
    blurb: 'Golden desert world. Helium-3 vents glow across its dunes.',
  },
  {
    id: 'thalassa', name: 'THALASSA', orbit: 640, size: 58, angle: 2.4,
    color: '#3fa7d6', dark: '#1d5a7a', atmosphere: 'rgba(63,167,214,0.4)',
    ring: false, resources: { he3: 6, titanium: 8, crystal: 2 },
    blurb: 'Ocean world under a cracked ice shell. Titanium reefs below.',
  },
  {
    id: 'kestrel', name: 'KESTREL', orbit: 830, size: 40, angle: 4.1,
    color: '#c65b4e', dark: '#7a2e24', atmosphere: 'rgba(198,91,78,0.35)',
    ring: true, resources: { he3: 4, titanium: 12, crystal: 1 },
    blurb: 'Rust-red ringed rock. Old mining drones still orbit it.',
  },
  {
    id: 'verdant', name: 'VERDANT', orbit: 1010, size: 52, angle: 5.5,
    color: '#58b368', dark: '#2c6b38', atmosphere: 'rgba(88,179,104,0.4)',
    ring: false, resources: { he3: 8, titanium: 6, crystal: 3 },
    blurb: 'A green world that should not be here. Something grows in its seas.',
  },
  {
    id: 'nimble', name: 'NIMBUS', orbit: 1190, size: 66, angle: 1.5,
    color: '#9b7ed9', dark: '#54407f', atmosphere: 'rgba(155,126,217,0.45)',
    ring: true, resources: { he3: 10, titanium: 5, crystal: 5 },
    blurb: 'Violet gas giant. Exotic crystals drift in its upper storms.',
  },
  {
    id: 'frost', name: 'FROSTBITE', orbit: 1380, size: 44, angle: 3.3,
    color: '#cfe8f5', dark: '#6f93a8', atmosphere: 'rgba(207,232,245,0.4)',
    ring: false, resources: { he3: 12, titanium: 10, crystal: 4 },
    blurb: 'The far iceball. Its frozen seas hide the richest veins.',
  },
];

// Sites that are not planets: the home station and the places the log calls
// anomalies. The Anomaly is the expedition's final destination.
export const STATION = { name: 'HELIOS STATION', orbit: 210, angle: 3.9, size: 30 };
export const ANOMALY = {
  name: 'THE ANOMALY', orbit: 1620, angle: 0.2, size: 34,
  blurb: 'A signal that answers back. Whatever it is, it is waiting.',
};
export const DERELICTS = [
  { name: 'DERELICT PROBE', orbit: 540, angle: 5.9, kind: 'probe',
    blurb: 'A dead probe from the first expedition. Its memory core is intact.' },
  { name: 'CRYSTAL FIELD', orbit: 930, angle: 0.1, kind: 'crystals',
    blurb: 'A drifting field of singing crystals. They hum when scanned.' },
  { name: 'ALIEN SIGNAL', orbit: 1290, angle: 2.2, kind: 'signal',
    blurb: 'A repeating prime-number pulse from empty space. It counts down.' },
];

// Asteroid belts: where the mineable rocks drift.
export const BELTS = [
  { orbit: 730, count: 14, width: 90 },
  { orbit: 1110, count: 16, width: 110 },
  { orbit: 1500, count: 12, width: 100 },
];

// What the expedition needs to call itself done.
export const GOAL = {
  planetsToSurvey: 6,
  crystalsToFinish: 0,   // no crystal gate: finishing is survey + the Anomaly
};

// Scoring shown on the end screen.
export const SCORE = {
  perPlanet: 100,
  perCrystal: 25,
  perHe3: 2,
  perTitanium: 2,
  hullBonus: 2,          // per hull point left, at completion
  fuelBonus: 1,          // per fuel point left, at completion
};

export const STEP = 1 / 60;
