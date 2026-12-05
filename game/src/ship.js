// The survey ship: how it flies, what it costs to fly, and the autopilot that
// flies it when the player clicks a destination (and that plays the screenshot
// scenes). The ship has real inertia: thrust accelerates, space drag slows,
// and every second of thrust burns fuel.

import { SHIP } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,   // nose points up at launch
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    target: null,          // {x, y} clicked nav target, or null
    invulnerable: 0,       // seconds of post-hit grace
    docked: false,
  };
}

/** Turn the ship toward an angle, limited by the turn rate. */
export function turnToward(ship, wanted, dt) {
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = SHIP.turnRate * dt;
  ship.angle += Math.max(-step, Math.min(step, diff));
}

/**
 * Fly the ship for one step. `thrust` is 0..1 (how hard the engine pushes),
 * `steer` is -1..1 (how hard it turns). Returns true while the engine burns.
 */
export function flyShip(ship, thrust, steer, dt) {
  ship.angle += steer * SHIP.turnRate * dt;
  const burning = thrust > 0 && ship.fuel > 0;
  ship.thrusting = burning;
  if (burning) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * thrust * dt);
  }
  ship.fuel = Math.max(0, ship.fuel - SHIP.fuelIdle * dt);
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  return burning;
}

/** Distance from the ship to a point. */
export function distanceTo(ship, x, y) {
  return Math.hypot(x - ship.x, y - ship.y);
}

/**
 * The autopilot: given a destination, work out the thrust and steering that
 * fly the ship there and slow it down as it arrives. It brakes by thrusting
 * against its own velocity once it is close, and it never thrusts when the
 * tank is dry. Returns {thrust, steer}.
 */
export function autopilotFly(ship, tx, ty, dt) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 24) return { thrust: 0, steer: 0 };
  const speed = Math.hypot(ship.vx, ship.vy);
  // Slow down early: the braking distance at current speed.
  const braking = (speed * speed) / (2 * SHIP.accel * 0.8);
  let wanted;
  if (dist < braking + 60 && speed > 40) {
    // Brake: point against the velocity.
    wanted = Math.atan2(-ship.vy, -ship.vx);
  } else {
    wanted = Math.atan2(dy, dx);
  }
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  // Only thrust when roughly facing the way we want to go.
  const thrust = Math.abs(diff) < 1.1 && ship.fuel > 0 ? 1 : 0;
  return { thrust, steer };
}
