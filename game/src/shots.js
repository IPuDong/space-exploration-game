// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the
// real rules forward from a fresh world for a fixed seed, steered by an
// autopilot that flies to planets, scans them and refuels at the station — so
// every screenshot is what a real game looks like, and the same seed always
// gives the same frame.

import { SHIP, STEP } from './config.js';
import { EVENT_LOSE, EVENT_WIN, nearestUnscanned, resetWorld, stepWorld } from './world.js';
import { distanceTo } from './ship.js';
import { SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 900;

/**
 * What the autopilot wants this step: where to fly, whether to scan or mine.
 * It surveys planets one by one, refuels at Helios Station when the tank runs
 * low, and ends at the Anomaly once every planet is scanned.
 */
function shotControls(world) {
  const ship = world.ship;
  const controls = { thrust: 0, steer: 0, scan: false, mine: false, navTarget: null };

  // Low fuel: go home and dock until the tank is nearly full.
  if (ship.fuel < 35 && !world.docked) {
    controls.navTarget = { x: world.station.x, y: world.station.y };
    return controls;
  }
  if (world.docked && ship.fuel < 92) return controls;

  // Find the next unscanned planet.
  const next = nearestUnscanned(world);
  if (next) {
    controls.navTarget = { x: next.x, y: next.y };
    world.scanTarget = next;
    return controls;
  }
  // All surveyed: fly to the Anomaly.
  controls.navTarget = { x: world.anomaly.x, y: world.anomaly.y };
  return controls;
}

/** Run the world forward with the shot autopilot for `seconds` of game time. */
function playForward(world, seconds, stopOnWin) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const controls = shotControls(world);
    if (controls.navTarget) world.ship.target = controls.navTarget;
    const events = stepWorld(world, controls, null, STEP);
    if (stopOnWin && (events & EVENT_WIN)) return true;
    if (events & EVENT_LOSE) return false;
  }
  return world.status === 'won';
}

/**
 * Set `world` to the named scene (start, play, scan or end) and return the
 * screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world, world.seed);
  if (name === 'start') {
    // A few seconds of ambient drift behind the title screen.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(world, { thrust: 0, steer: 0, scan: false, mine: false, navTarget: null }, null, STEP);
    }
    world.ship.target = null;
    return SCREEN_TITLE;
  }
  if (name === 'play') {
    playForward(world, PLAY_SECONDS, false);
    return SCREEN_PLAY;
  }
  if (name === 'scan') {
    // Fly until two planets are scanned, then stage a third scan halfway.
    const steps = Math.floor(240 / STEP);
    for (let i = 0; i < steps; i += 1) {
      const controls = shotControls(world);
      if (controls.navTarget) world.ship.target = controls.navTarget;
      stepWorld(world, controls, null, STEP);
      if (world.surveyed >= 2) break;
    }
    const next = nearestUnscanned(world);
    if (next) {
      world.scanTarget = next;
      world.ship.target = { x: next.x, y: next.y };
      // Fly into scan range, then hold the scan until it is about halfway.
      for (let i = 0; i < Math.floor(180 / STEP); i += 1) {
        const d = distanceTo(world.ship, next.x, next.y);
        if (d < SHIP.scanRange + next.size * 0.6) {
          world.ship.target = null;
          world.ship.vx = 0;
          world.ship.vy = 0;
          const controls = { thrust: 0, steer: 0, scan: true, mine: false, navTarget: null };
          stepWorld(world, controls, null, STEP);
          if (world.scanProgress >= 0.55 || world.status !== 'playing') break;
          continue;
        }
        const controls = shotControls(world);
        if (controls.navTarget) world.ship.target = controls.navTarget;
        stepWorld(world, controls, null, STEP);
        if (world.status !== 'playing') break;
      }
    }
    return SCREEN_PLAY;
  }
  // end: play until the expedition completes (or the time cap runs out).
  const won = playForward(world, END_LIMIT_SECONDS, true);
  return won ? SCREEN_COMPLETE : SCREEN_PLAY;
}
