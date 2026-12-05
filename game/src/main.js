// Starfall Survey — the entry point. Wires the canvas, the input, the sound
// and the world together, runs the fixed-step loop, and owns the screens:
// title, playing, paused, complete and failed. A `?shot=` query stages one
// of the screenshot scenes instead (see shots.js) and freezes the frame.

import { STEP, VIEW } from './config.js';
import { createAudio, setHum } from './audio.js';
import { createInput, endFrame, keyDown, keyPressed, mouseClicked } from './input.js';
import { createWorld, nextHint, resetWorld, stepWorld } from './world.js';
import {
  SCREEN_COMPLETE,
  SCREEN_FAILED,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  drawComplete,
  drawFailed,
  drawHUD,
  drawPaused,
  drawTitle,
  drawWorld,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(seed);
resetWorld(world, seed);

let screen = SCREEN_TITLE;
let bestSurvey = 0;
let lastStatus = '';

function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW.width / rect.width;
  const scaleY = VIEW.height / rect.height;
  return {
    x: world.camera.x + (clientX - rect.left) * scaleX,
    y: world.camera.y + (clientY - rect.top) * scaleY,
  };
}

/** What the player clicked on: a planet, a mineable asteroid, or open space. */
function clickTarget(wx, wy) {
  for (const planet of world.planets) {
    if (Math.hypot(planet.x - wx, planet.y - wy) < planet.size + 24) {
      return { kind: 'planet', x: planet.x, y: planet.y, planet };
    }
  }
  for (const rock of world.asteroids) {
    if (!rock.mined && rock.resource && Math.hypot(rock.x - wx, rock.y - wy) < rock.r + 14) {
      return { kind: 'asteroid', x: rock.x, y: rock.y, rock };
    }
  }
  for (const site of world.derelicts) {
    if (!site.scanned && Math.hypot(site.x - wx, site.y - wy) < 40) {
      return { kind: 'site', x: site.x, y: site.y, site };
    }
  }
  if (Math.hypot(world.anomaly.x - wx, world.anomaly.y - wy) < 70) {
    return { kind: 'anomaly', x: world.anomaly.x, y: world.anomaly.y };
  }
  return { kind: 'point', x: wx, y: wy };
}

function launch() {
  screen = SCREEN_PLAY;
}

function restart() {
  resetWorld(world, seed);
  screen = SCREEN_PLAY;
}

function announce() {
  const text = world.status === 'playing'
    ? `Survey ${world.surveyed} of 6 planets. Fuel ${Math.round(world.ship.fuel)}, hull ${Math.round(world.ship.hull)}. ${nextHint(world)}`
    : world.status === 'won'
      ? `Expedition complete. Score ${world.score}.`
      : world.status === 'lost'
        ? 'Mission failed.'
        : 'Starfall Survey. Press Enter to launch.';
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

function frame() {
  // --- one-shot keys, handled by screen ---
  if (keyPressed(input, 'm')) {
    audio.muted = !audio.muted;
    if (audio.muted) setHum(audio, false);
  }
  if (screen === SCREEN_TITLE) {
    if (keyPressed(input, 'enter') || mouseClicked(input)) launch();
  } else if (screen === SCREEN_PLAY) {
    if (keyPressed(input, 'p')) {
      screen = SCREEN_PAUSED;
      setHum(audio, false);
    }
  } else if (screen === SCREEN_PAUSED) {
    if (keyPressed(input, 'p') || mouseClicked(input)) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_COMPLETE || screen === SCREEN_FAILED) {
    if (keyPressed(input, 'r') || keyPressed(input, 'enter') || mouseClicked(input)) restart();
  }

  // --- playing: read the controls and step the world ---
  if (screen === SCREEN_PLAY) {
    const manual = keyDown(input, 'w') || keyDown(input, 'arrowup')
      || keyDown(input, 'a') || keyDown(input, 'arrowleft')
      || keyDown(input, 'd') || keyDown(input, 'arrowright')
      || keyDown(input, 's') || keyDown(input, 'arrowdown');
    if (manual) world.ship.target = null;

    let thrust = 0;
    let steer = 0;
    if (keyDown(input, 'w') || keyDown(input, 'arrowup')) thrust = 1;
    if (keyDown(input, 's') || keyDown(input, 'arrowdown')) thrust = -0.6;
    if (keyDown(input, 'a') || keyDown(input, 'arrowleft')) steer -= 1;
    if (keyDown(input, 'd') || keyDown(input, 'arrowright')) steer += 1;

    if (mouseClicked(input)) {
      const at = screenToWorld(input.mouse.clickX, input.mouse.clickY);
      const target = clickTarget(at.x, at.y);
      world.ship.target = { x: target.x, y: target.y };
      if (target.kind === 'planet') world.scanTarget = target.planet;
      if (target.kind === 'site') world.scanTarget = target.site;
      if (target.kind === 'asteroid') world.mineTarget = target.rock;
    }

    const controls = {
      thrust,
      steer,
      scan: keyDown(input, 'e'),
      mine: keyDown(input, ' '),
      navTarget: null,
    };
    stepWorld(world, controls, audio, STEP);
    setHum(audio, world.ship.thrusting);
    bestSurvey = Math.max(bestSurvey, world.surveyed);
    if (world.status === 'won') {
      screen = SCREEN_COMPLETE;
      setHum(audio, false);
    } else if (world.status === 'lost') {
      screen = SCREEN_FAILED;
      setHum(audio, false);
    }
  }

  // --- draw ---
  if (screen === SCREEN_TITLE) drawTitle(ctx, world, bestSurvey);
  else if (screen === SCREEN_PAUSED) {
    drawWorld(ctx, world);
    drawHUD(ctx, world);
    drawPaused(ctx);
  } else if (screen === SCREEN_COMPLETE) drawComplete(ctx, world);
  else if (screen === SCREEN_FAILED) drawFailed(ctx, world);
  else {
    drawWorld(ctx, world);
    drawHUD(ctx, world);
  }
  announce();
  endFrame(input);
}

// Screenshot scenes: stage the world, draw one frozen frame, and signal the
// screenshot tool. Otherwise run the game loop.
if (shot) {
  const staged = stageShot(shot, world);
  screen = staged;
  if (staged === SCREEN_TITLE) drawTitle(ctx, world, bestSurvey);
  else if (staged === SCREEN_COMPLETE) drawComplete(ctx, world);
  else {
    drawWorld(ctx, world);
    drawHUD(ctx, world);
  }
  announce();
  window.__shotReady = true;
} else {
  const loop = () => {
    frame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.__ready = true;
}
