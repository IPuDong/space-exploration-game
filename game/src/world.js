// The world of the Vela Reach: one star system, six planets, a home station,
// three derelict sites, the Anomaly, and the asteroid belts — all generated
// from a single seed, so the same seed always builds the same system. This
// file owns the rules: flying, scanning, mining, docking, damage, winning
// and losing. Rendering lives in render.js and never changes the rules.

import { ANOMALY, BELTS, DERELICTS, GOAL, MINE, PLANETS, SCAN, SHIP, STATION, WORLD } from './config.js';
import { createLog, logAdd } from './log.js';
import { makeRandom, pick, range, rangeInt } from './random.js';
import { autopilotFly, createShip, distanceTo, flyShip } from './ship.js';
import { soundFound, soundHit, soundLose, soundMine, soundWin } from './audio.js';

export const EVENT_SCAN = 1;
export const EVENT_FOUND = 2;
export const EVENT_HIT = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;

const STAR = { x: WORLD.width / 2, y: WORLD.height / 2 };

function orbitPoint(orbit, angle) {
  return { x: STAR.x + Math.cos(angle) * orbit, y: STAR.y + Math.sin(angle) * orbit };
}

export function createWorld(seed) {
  return {
    seed,
    time: 0,
    status: 'playing',
    lostReason: null,
    ship: null,
    planets: [],
    station: null,
    anomaly: null,
    derelicts: [],
    asteroids: [],
    stars: [],
    nebulas: [],
    resources: { he3: 0, titanium: 0, crystal: 0, data: 0 },
    surveyed: 0,
    scanTarget: null,
    scanProgress: 0,
    mineTarget: null,
    mineProgress: 0,
    docked: false,
    dockedLogged: false,
    strandedTimer: 0,
    particles: [],
    log: createLog(),
    score: 0,
    camera: { x: 0, y: 0 },
  };
}

/** Build a fresh system from the seed. The ship launches from Helios Station. */
export function resetWorld(world, seed) {
  const random = makeRandom(seed);
  world.seed = seed;
  world.time = 0;
  world.status = 'playing';
  world.lostReason = null;
  world.resources = { he3: 0, titanium: 0, crystal: 0, data: 0 };
  world.surveyed = 0;
  world.scanTarget = null;
  world.scanProgress = 0;
  world.mineTarget = null;
  world.mineProgress = 0;
  world.docked = false;
  world.dockedLogged = false;
  world.strandedTimer = 0;
  world.particles = [];
  world.log = createLog();
  world.score = 0;

  // Starfield: three parallax layers of stars, and slow nebula clouds.
  world.stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [150, 100, 60][layer];
    for (let i = 0; i < count; i += 1) {
      world.stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        layer,
        size: range(random, 0.6, 1.4 + layer * 0.5),
        twinkle: range(random, 0, Math.PI * 2),
      });
    }
  }
  world.nebulas = [];
  const nebulaColors = ['124, 58, 237', '14, 165, 233', '249, 115, 22', '16, 185, 129'];
  for (let i = 0; i < 7; i += 1) {
    world.nebulas.push({
      x: range(random, 200, WORLD.width - 200),
      y: range(random, 200, WORLD.height - 200),
      r: range(random, 260, 520),
      color: pick(random, nebulaColors),
      alpha: range(random, 0.05, 0.1),
    });
  }

  // Planets on their orbits, each with its own craters for texture.
  world.planets = PLANETS.map((def) => {
    const at = orbitPoint(def.orbit, def.angle);
    const craters = [];
    for (let i = 0; i < 9; i += 1) {
      craters.push({
        x: range(random, -def.size * 0.6, def.size * 0.6),
        y: range(random, -def.size * 0.6, def.size * 0.6),
        r: range(random, def.size * 0.06, def.size * 0.18),
      });
    }
    return {
      ...def,
      ...at,
      orbitAngle: def.angle,
      orbitSpeed: 0.004 + random() * 0.004,
      scanned: false,
      craters,
    };
  });

  const stationAt = orbitPoint(STATION.orbit, STATION.angle);
  world.station = { ...STATION, ...stationAt };
  world.ship = createShip(stationAt.x + 70, stationAt.y + 40);

  const anomalyAt = orbitPoint(ANOMALY.orbit, ANOMALY.angle);
  world.anomaly = { ...ANOMALY, ...anomalyAt, reached: false };

  world.derelicts = DERELICTS.map((def) => {
    const at = orbitPoint(def.orbit, def.angle);
    return { ...def, ...at, scanned: false, scanProgress: 0 };
  });

  // Asteroid belts: drifting rocks, some carrying mineable resources.
  world.asteroids = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i += 1) {
      const angle = random() * Math.PI * 2;
      const orbit = belt.orbit + range(random, -belt.width, belt.width);
      const at = orbitPoint(orbit, angle);
      const roll = random();
      const resource = roll < 0.38 ? 'he3' : roll < 0.66 ? 'titanium' : roll < 0.8 ? 'crystal' : null;
      const verts = [];
      const points = rangeInt(random, 7, 10);
      for (let v = 0; v < points; v += 1) {
        verts.push(range(random, 0.7, 1.15));
      }
      world.asteroids.push({
        x: at.x, y: at.y,
        vx: range(random, -9, 9), vy: range(random, -9, 9),
        r: range(random, 11, 26),
        verts,
        spin: range(random, 0, Math.PI * 2),
        spinSpeed: range(random, -0.4, 0.4),
        resource,
        mined: false,
      });
    }
  }

  logAdd(world.log, 'info', 'Expedition launched from Helios Station. Survey the six planets of the Vela Reach.', 0);
  logAdd(world.log, 'info', 'Click a planet to fly there. Press E near one to scan it.', 0);
  updateCamera(world);
  return world;
}

/** Keep the camera centred on the ship, clamped inside the system. */
export function updateCamera(world) {
  const { width, height } = { width: 1280, height: 800 };
  world.camera.x = Math.max(0, Math.min(WORLD.width - width, world.ship.x - width / 2));
  world.camera.y = Math.max(0, Math.min(WORLD.height - height, world.ship.y - height / 2));
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
      life: 0.5 + Math.random() * 0.5, maxLife: 1,
      color, size: 1.5 + Math.random() * 2.5,
    });
  }
  if (world.particles.length > 320) world.particles.splice(0, world.particles.length - 320);
}

function nearestUnscannedPlanet(world) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.planets) {
    if (planet.scanned) continue;
    const d = distanceTo(world.ship, planet.x, planet.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

function nearestMineable(world) {
  let best = null;
  let bestDist = Infinity;
  for (const rock of world.asteroids) {
    if (rock.mined || !rock.resource) continue;
    const d = distanceTo(world.ship, rock.x, rock.y);
    if (d < bestDist) {
      bestDist = d;
      best = rock;
    }
  }
  return best;
}

function finishScan(world, planet) {
  planet.scanned = true;
  world.surveyed += 1;
  world.resources.he3 += planet.resources.he3;
  world.resources.titanium += planet.resources.titanium;
  world.resources.crystal += planet.resources.crystal;
  world.resources.data += SCAN.dataPerPlanet;
  logAdd(world.log, 'scan', `Scanned ${planet.name} — ${planet.blurb}`, world.time);
  burst(world, planet.x, planet.y, planet.color, 26, 120);
  return EVENT_SCAN | EVENT_FOUND;
}

function finishDerelict(world, site) {
  site.scanned = true;
  world.resources.data += 6;
  world.resources.crystal += 1;
  logAdd(world.log, 'find', `Found ${site.name} — ${site.blurb} (+6 data, +1 crystal)`, world.time);
  burst(world, site.x, site.y, '#7dd3fc', 20, 100);
  return EVENT_SCAN | EVENT_FOUND;
}

/**
 * One fixed step of the game. `controls` carries what the player (or the
 * autopilot) wants this step: thrust 0..1, steer -1..1, scan and mine booleans,
 * and a navTarget the autopilot should fly to. Returns event flags for the frame.
 */
export function stepWorld(world, controls, audio, dt) {
  if (world.status !== 'playing') return 0;
  let events = 0;
  const ship = world.ship;
  world.time += dt;

  // --- flying: manual thrust, or the autopilot when a nav target is set ---
  let thrust = controls.thrust;
  let steer = controls.steer;
  if (ship.target) {
    const nav = autopilotFly(ship, ship.target.x, ship.target.y, dt);
    thrust = nav.thrust;
    steer = nav.steer;
    if (distanceTo(ship, ship.target.x, ship.target.y) < 30) ship.target = null;
  }
  const burning = flyShip(ship, thrust, steer, dt);
  if (burning && Math.random() < 0.35) {
    world.particles.push({
      x: ship.x - Math.cos(ship.angle) * 16,
      y: ship.y - Math.sin(ship.angle) * 16,
      vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
      life: 0.4, maxLife: 0.4, color: '#fb923c', size: 2,
    });
  }

  // Keep the ship inside the system.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Planets drift slowly along their orbits.
  for (const planet of world.planets) {
    planet.orbitAngle += planet.orbitSpeed * dt;
    const at = orbitPoint(planet.orbit, planet.orbitAngle);
    planet.x = at.x;
    planet.y = at.y;
  }

  // Asteroids drift and spin.
  for (const rock of world.asteroids) {
    if (rock.mined) continue;
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.spin += rock.spinSpeed * dt;
    if (rock.x < 30 || rock.x > WORLD.width - 30) rock.vx *= -1;
    if (rock.y < 30 || rock.y > WORLD.height - 30) rock.vy *= -1;
  }

  // --- asteroid collisions: hard hits damage the hull ---
  for (const rock of world.asteroids) {
    if (rock.mined) continue;
    const d = distanceTo(ship, rock.x, rock.y);
    if (d < SHIP.radius + rock.r && ship.invulnerable <= 0) {
      ship.hull = Math.max(0, ship.hull - SHIP.collisionDamage);
      ship.invulnerable = SHIP.collisionCooldown;
      const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
      ship.vx += Math.cos(push) * 160;
      ship.vy += Math.sin(push) * 160;
      logAdd(world.log, 'warn', `Hull hit! Asteroid impact — hull at ${Math.round(ship.hull)}%.`, world.time);
      burst(world, ship.x, ship.y, '#f87171', 18, 140);
      events |= EVENT_HIT;
      soundHit(audio);
      break;
    }
  }

  // --- docking: Helios Station refuels and repairs ---
  const stationDist = distanceTo(ship, world.station.x, world.station.y);
  world.docked = stationDist < SHIP.dockRange;
  if (world.docked) {
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.refuelRate * dt);
    ship.hull = Math.min(SHIP.hullMax, ship.hull + SHIP.repairRate * dt);
    if (!world.dockedLogged) {
      world.dockedLogged = true;
      logAdd(world.log, 'info', 'Docked at Helios Station — refuelling and repairing.', world.time);
    }
  } else {
    world.dockedLogged = false;
  }

  // --- scanning: hold E (or click-to-scan) near a planet or a derelict site ---
  let scanCandidate = null;
  let scanSeconds = SCAN.seconds;
  if (world.scanTarget && !world.scanTarget.scanned) {
    const target = world.scanTarget;
    const d = distanceTo(ship, target.x, target.y);
    const range = target.size ? SHIP.scanRange + target.size : SHIP.scanRange;
    if (d < range) {
      scanCandidate = target;
      scanSeconds = target.size ? SCAN.seconds : 1.6;
    }
  }
  if (!scanCandidate && controls.scan) {
    for (const planet of world.planets) {
      if (planet.scanned) continue;
      if (distanceTo(ship, planet.x, planet.y) < SHIP.scanRange + planet.size) {
        scanCandidate = planet;
        break;
      }
    }
    if (!scanCandidate) {
      for (const site of world.derelicts) {
        if (site.scanned) continue;
        if (distanceTo(ship, site.x, site.y) < SHIP.scanRange) {
          scanCandidate = site;
          scanSeconds = 1.6;
          break;
        }
      }
    }
  }
  if (scanCandidate) {
    world.scanTarget = scanCandidate;
    world.scanProgress += dt / scanSeconds;
    if (world.scanProgress >= 1) {
      world.scanProgress = 0;
      if (scanCandidate.size) events |= finishScan(world, scanCandidate);
      else events |= finishDerelict(world, scanCandidate);
      world.scanTarget = null;
      soundFound(audio);
    }
  } else {
    world.scanProgress = Math.max(0, world.scanProgress - dt * 0.5);
    if (!controls.scan) world.scanTarget = null;
  }

  // --- mining: hold Space near a resource asteroid ---
  let mineCandidate = null;
  if (world.mineTarget && !world.mineTarget.mined) {
    if (distanceTo(ship, world.mineTarget.x, world.mineTarget.y) < SHIP.mineRange + world.mineTarget.r) {
      mineCandidate = world.mineTarget;
    }
  }
  if (!mineCandidate && controls.mine) {
    const nearest = nearestMineable(world);
    if (nearest && distanceTo(ship, nearest.x, nearest.y) < SHIP.mineRange + nearest.r) {
      mineCandidate = nearest;
    }
  }
  if (mineCandidate) {
    world.mineTarget = mineCandidate;
    world.mineProgress += dt / MINE.seconds;
    if (Math.random() < 0.3) {
      world.particles.push({
        x: mineCandidate.x + (Math.random() - 0.5) * mineCandidate.r,
        y: mineCandidate.y + (Math.random() - 0.5) * mineCandidate.r,
        vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
        life: 0.5, maxLife: 0.5, color: '#fde68a', size: 2,
      });
    }
    if (world.mineProgress >= 1) {
      world.mineProgress = 0;
      mineCandidate.mined = true;
      const yield_ = MINE.yields[mineCandidate.resource];
      if (mineCandidate.resource === 'he3') world.resources.he3 += yield_;
      if (mineCandidate.resource === 'titanium') world.resources.titanium += yield_;
      if (mineCandidate.resource === 'crystal') world.resources.crystal += yield_;
      const label = mineCandidate.resource === 'he3' ? 'Helium-3' : mineCandidate.resource === 'titanium' ? 'Titanium' : 'Exotic Crystals';
      logAdd(world.log, 'find', `Mined an asteroid — +${yield_} ${label}.`, world.time);
      burst(world, mineCandidate.x, mineCandidate.y, '#fde68a', 16, 110);
      events |= EVENT_FOUND;
      world.mineTarget = null;
      soundMine(audio);
    }
  } else {
    world.mineProgress = Math.max(0, world.mineProgress - dt * 0.5);
    if (!controls.mine) world.mineTarget = null;
  }

  // --- the Anomaly: the expedition ends when every planet is surveyed ---
  const anomalyDist = distanceTo(ship, world.anomaly.x, world.anomaly.y);
  if (anomalyDist < 170 && !world.anomaly.reached) {
    if (world.surveyed >= GOAL.planetsToSurvey) {
      world.anomaly.reached = true;
      world.resources.data += SCAN.anomalyData;
      world.status = 'won';
      world.score = world.surveyed * 100
        + world.resources.crystal * 25
        + world.resources.he3 * 2
        + world.resources.titanium * 2
        + Math.round(ship.hull) * 2
        + Math.round(ship.fuel);
      logAdd(world.log, 'scan', `Reached THE ANOMALY — ${ANOMALY.blurb} Expedition complete.`, world.time);
      burst(world, world.anomaly.x, world.anomaly.y, '#c4b5fd', 40, 160);
      events |= EVENT_WIN;
      soundWin(audio);
    } else if (!world.anomaly.warned) {
      world.anomaly.warned = true;
      logAdd(world.log, 'warn', `The Anomaly waits — survey all six planets first (${world.surveyed}/6).`, world.time);
    }
  }
  if (anomalyDist >= 220) world.anomaly.warned = false;

  // --- losing: hull gone, or stranded with an empty tank ---
  if (ship.hull <= 0) {
    world.status = 'lost';
    world.lostReason = 'hull';
    logAdd(world.log, 'warn', 'Hull integrity lost. The SS Starfall is gone.', world.time);
    burst(world, ship.x, ship.y, '#f87171', 40, 200);
    events |= EVENT_LOSE;
    soundLose(audio);
  } else if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 12 && !world.docked) {
    world.strandedTimer += dt;
    if (world.strandedTimer > 3) {
      world.status = 'lost';
      world.lostReason = 'fuel';
      logAdd(world.log, 'warn', 'Fuel exhausted, adrift far from Helios Station. The expedition ends here.', world.time);
      events |= EVENT_LOSE;
      soundLose(audio);
    }
  } else {
    world.strandedTimer = 0;
  }

  // Particles age.
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  updateCamera(world);
  return events;
}

/** The nearest unscanned planet, for the autopilot and the hint line. */
export function nearestUnscanned(world) {
  return nearestUnscannedPlanet(world);
}

/** A short hint about what to do next, shown under the HUD. */
export function nextHint(world) {
  if (world.status !== 'playing') return '';
  if (world.surveyed < GOAL.planetsToSurvey) {
    const next = nearestUnscannedPlanet(world);
    if (world.ship.fuel < 30) return 'Fuel low — return to Helios Station to refuel.';
    if (next) return `Next: survey ${next.name} — click it to fly there, press E in range to scan.`;
    return 'Survey the remaining planets.';
  }
  return 'All planets surveyed — fly to THE ANOMALY to complete the expedition.';
}
