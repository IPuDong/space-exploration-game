// Everything the player sees, drawn on one canvas. The world (starfield,
// nebulae, planets, ship, asteroids), the HUD (resources, survey progress),
// the discovery log, the minimap, and the title / pause / end screens. This
// file never changes the rules — it only reads the world and draws it.

import { SHIP, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'playing';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_FAILED = 'failed';

const FONT_HUD = 'bold 13px "Segoe UI", system-ui, sans-serif';
const FONT_BIG = 'bold 15px "Segoe UI", system-ui, sans-serif';
const FONT_LOG = '12px "Courier New", monospace';
const FONT_TITLE = 'bold 64px "Segoe UI", system-ui, sans-serif';
const FONT_SUB = '20px "Segoe UI", system-ui, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : line + ' ' + word;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** Draw the star system: background, planets, station, sites, asteroids, ship. */
export function drawWorld(ctx, world) {
  const cam = world.camera;
  const w = VIEW.width;
  const h = VIEW.height;

  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b1d');
  bg.addColorStop(0.55, '#05070f');
  bg.addColorStop(1, '#0a0618');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Nebula clouds (screen-space, slow drift with the camera).
  for (const neb of world.nebulas) {
    const sx = neb.x - cam.x * 0.85;
    const sy = neb.y - cam.y * 0.85;
    if (sx < -neb.r || sx > w + neb.r || sy < -neb.r || sy > h + neb.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, `rgba(${neb.color},${neb.alpha})`);
    g.addColorStop(1, `rgba(${neb.color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }

  // Stars, three parallax layers.
  for (const star of world.stars) {
    const depth = [0.25, 0.5, 0.8][star.layer];
    const sx = star.x - cam.x * depth;
    const sy = star.y - cam.y * depth;
    const wrappedX = ((sx % 1400) + 1400) % 1400 - 60;
    const wrappedY = ((sy % 920) + 920) % 920 - 60;
    if (wrappedX < -4 || wrappedX > w + 4 || wrappedY < -4 || wrappedY > h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.7 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.fillRect(wrappedX, wrappedY, star.size, star.size);
  }
  ctx.globalAlpha = 1;

  const toScreen = (x, y) => ({ x: x - cam.x, y: y - cam.y });
  const onScreen = (x, y, r) => x > -r && x < w + r && y > -r && y < h + r;
  // Keep centered world labels inside the viewport so they never clip at edges.
  const labelX = (x) => Math.max(80, Math.min(w - 80, x));

  // The star at the system's heart.
  const starAt = toScreen(2100, 1400);
  if (onScreen(starAt.x, starAt.y, 260)) {
    const glow = ctx.createRadialGradient(starAt.x, starAt.y, 0, starAt.x, starAt.y, 240);
    glow.addColorStop(0, 'rgba(255,214,120,0.5)');
    glow.addColorStop(0.4, 'rgba(255,170,60,0.16)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(starAt.x - 240, starAt.y - 240, 480, 480);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(starAt.x, starAt.y, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7dd';
    ctx.beginPath();
    ctx.arc(starAt.x, starAt.y, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Asteroids.
  for (const rock of world.asteroids) {
    if (rock.mined) continue;
    const at = toScreen(rock.x, rock.y);
    if (!onScreen(at.x, at.y, rock.r + 20)) continue;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(rock.spin);
    ctx.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const angle = (i / rock.verts.length) * Math.PI * 2;
      const r = rock.r * rock.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#6b6257';
    ctx.fill();
    ctx.strokeStyle = '#3f3a33';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    if (rock.resource) {
      const color = rock.resource === 'he3' ? '#fde047' : rock.resource === 'titanium' ? '#93c5fd' : '#c4b5fd';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(world.time * 2 + rock.x);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(at.x, at.y, rock.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (world.mineTarget === rock && world.mineProgress > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(at.x, at.y, rock.r + 9, -Math.PI / 2, -Math.PI / 2 + world.mineProgress * Math.PI * 2);
      ctx.stroke();
    }
  }

  // Planets.
  for (const planet of world.planets) {
    const at = toScreen(planet.x, planet.y);
    if (!onScreen(at.x, at.y, planet.size + 90)) continue;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(at.x, at.y, planet.size * 0.7, at.x, at.y, planet.size * 1.5);
    glow.addColorStop(0, planet.atmosphere);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(at.x, at.y, planet.size * 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Ring.
    if (planet.ring) {
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(-0.42);
      ctx.strokeStyle = 'rgba(220,210,190,0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.size * 1.7, planet.size * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Body: lit from the top-left.
    const body = ctx.createRadialGradient(
      at.x - planet.size * 0.35, at.y - planet.size * 0.35, planet.size * 0.1,
      at.x, at.y, planet.size,
    );
    body.addColorStop(0, planet.color);
    body.addColorStop(1, planet.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(at.x, at.y, planet.size, 0, Math.PI * 2);
    ctx.fill();
    // Craters.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const crater of planet.craters) {
      ctx.beginPath();
      ctx.arc(at.x + crater.x, at.y + crater.y, crater.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Name and scan state.
    ctx.font = FONT_HUD;
    ctx.textAlign = 'center';
    ctx.fillStyle = planet.scanned ? '#86efac' : '#e8edf7';
    ctx.fillText(planet.scanned ? `✓ ${planet.name}` : planet.name, labelX(at.x), at.y - planet.size - 12);
    if (!planet.scanned) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(at.x + planet.size + 14, at.y - planet.size - 8, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('?', at.x + planet.size + 14, at.y - planet.size - 4);
    }
    // Scan progress ring.
    if (world.scanTarget === planet && world.scanProgress > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(at.x, at.y, planet.size + 12, -Math.PI / 2, -Math.PI / 2 + world.scanProgress * Math.PI * 2);
      ctx.stroke();
      ctx.font = FONT_HUD;
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`SCANNING ${Math.round(world.scanProgress * 100)}%`, labelX(at.x), at.y + planet.size + 26);
    }
  }

  // Helios Station.
  {
    const at = toScreen(world.station.x, world.station.y);
    if (onScreen(at.x, at.y, 120)) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(at.x - 5, at.y - 5, 10, 10);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(at.x - 30, at.y);
      ctx.lineTo(at.x - 46, at.y);
      ctx.moveTo(at.x + 30, at.y);
      ctx.lineTo(at.x + 46, at.y);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(at.x - 48, at.y, 4, 0, Math.PI * 2);
      ctx.arc(at.x + 48, at.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = FONT_HUD;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8edf7';
      ctx.fillText('HELIOS STATION', labelX(at.x), at.y - 44);
      if (world.docked) {
        ctx.fillStyle = '#86efac';
        ctx.fillText('DOCKED — REFUELLING', labelX(at.x), at.y + 52);
      }
    }
  }

  // The Anomaly: a swirling violet vortex.
  {
    const at = toScreen(world.anomaly.x, world.anomaly.y);
    if (onScreen(at.x, at.y, 160)) {
      const pulse = 1 + 0.08 * Math.sin(world.time * 2.2);
      const glow = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, 90 * pulse);
      glow.addColorStop(0, 'rgba(196,181,253,0.55)');
      glow.addColorStop(0.5, 'rgba(139,92,246,0.22)');
      glow.addColorStop(1, 'rgba(139,92,246,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 90 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c4b5fd';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i += 1) {
        const start = world.time * 0.9 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(at.x, at.y, 26 + i * 9, start, start + Math.PI * 1.2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ede9fe';
      ctx.beginPath();
      ctx.arc(at.x, at.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = FONT_HUD;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ddd6fe';
      ctx.fillText('THE ANOMALY', labelX(at.x), at.y - 58);
    }
  }

  // Derelict sites.
  for (const site of world.derelicts) {
    const at = toScreen(site.x, site.y);
    if (!onScreen(at.x, at.y, 90)) continue;
    ctx.save();
    ctx.translate(at.x, at.y);
    if (site.kind === 'probe') {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-9, -6, 18, 12);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(-22, -12);
      ctx.moveTo(9, 0);
      ctx.lineTo(22, 12);
      ctx.stroke();
    } else if (site.kind === 'crystals') {
      ctx.fillStyle = '#a78bfa';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 11, 10);
        ctx.lineTo(i * 11 - 5, -8);
        ctx.lineTo(i * 11 + 5, -8);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = `rgba(125,211,252,${0.5 + 0.4 * Math.sin(world.time * 3)})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(0, 0, 10 + i * 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.font = FONT_HUD;
    ctx.textAlign = 'center';
    ctx.fillStyle = site.scanned ? '#86efac' : '#e8edf7';
    ctx.fillText(site.scanned ? `✓ ${site.name}` : site.name, labelX(at.x), at.y - 30);
  }

  // Nav target marker.
  if (world.ship.target) {
    const at = toScreen(world.ship.target.x, world.ship.target.y);
    ctx.strokeStyle = 'rgba(56,189,248,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(at.x, at.y, 12, 0, Math.PI * 2);
    ctx.moveTo(at.x - 18, at.y);
    ctx.lineTo(at.x - 6, at.y);
    ctx.moveTo(at.x + 6, at.y);
    ctx.lineTo(at.x + 18, at.y);
    ctx.moveTo(at.x, at.y - 18);
    ctx.lineTo(at.x, at.y - 6);
    ctx.moveTo(at.x, at.y + 6);
    ctx.lineTo(at.x, at.y + 18);
    ctx.stroke();
    const shipAt = toScreen(world.ship.x, world.ship.y);
    ctx.setLineDash([4, 8]);
    ctx.strokeStyle = 'rgba(56,189,248,0.35)';
    ctx.beginPath();
    ctx.moveTo(shipAt.x, shipAt.y);
    ctx.lineTo(at.x, at.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Particles.
  for (const p of world.particles) {
    const at = toScreen(p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(at.x - p.size / 2, at.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // The ship.
  {
    const at = toScreen(world.ship.x, world.ship.y);
    const ship = world.ship;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
      flame.addColorStop(0, 'rgba(251,146,60,0.9)');
      flame.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (ship.invulnerable > 0 && Math.floor(world.time * 10) % 2 === 0) {
      ctx.strokeStyle = 'rgba(248,113,113,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 22, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** The top bar, resource panel, discovery log, minimap and hints. */
export function drawHUD(ctx, world) {
  const w = VIEW.width;
  const ship = world.ship;
  const res = world.resources;

  // Top bar.
  ctx.fillStyle = 'rgba(5,8,18,0.82)';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STARFALL SURVEY', 14, 29);
  ctx.font = FONT_HUD;
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  const objective = world.surveyed < 6
    ? `Survey the planets  ${world.surveyed}/6`
    : 'All planets surveyed — reach THE ANOMALY';
  ctx.fillText(objective, w / 2, 29);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde68a';
  ctx.fillText(`DATA ${res.data}   SCORE ${world.score}`, w - 14, 29);

  // Resource panel (left).
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  roundRect(ctx, 12, 58, 216, 208, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = FONT_BIG;
  ctx.fillStyle = '#e8edf7';
  ctx.fillText('SHIP & CARGO', 26, 82);
  ctx.font = FONT_HUD;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('FUEL', 26, 110);
  bar(ctx, 78, 100, 128, 11, ship.fuel / SHIP.fuelMax, ship.fuel < 25 ? '#f87171' : '#fbbf24', '#1e293b');
  ctx.fillStyle = '#e8edf7';
  ctx.fillText(`${Math.round(ship.fuel)}`, 212, 110);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('HULL', 26, 134);
  bar(ctx, 78, 124, 128, 11, ship.hull / SHIP.hullMax, ship.hull < 30 ? '#f87171' : '#34d399', '#1e293b');
  ctx.fillStyle = '#e8edf7';
  ctx.fillText(`${Math.round(ship.hull)}`, 212, 134);
  const rows = [
    ['HELIUM-3', res.he3, '#fde047'],
    ['TITANIUM', res.titanium, '#93c5fd'],
    ['CRYSTALS', res.crystal, '#c4b5fd'],
    ['SURVEY', `${world.surveyed}/6`, '#86efac'],
  ];
  let y = 162;
  for (const [label, value, color] of rows) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(label, 26, y);
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(value), 212, y);
    ctx.font = FONT_HUD;
    ctx.textAlign = 'left';
    y += 24;
  }

  // Discovery log (right).
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  roundRect(ctx, 1012, 58, 256, 262, 10);
  ctx.fill();
  ctx.font = FONT_BIG;
  ctx.fillStyle = '#e8edf7';
  ctx.fillText('DISCOVERY LOG', 1026, 82);
  ctx.font = FONT_LOG;
  const shown = world.log.entries.slice(0, 6);
  let ly = 104;
  for (const entry of shown) {
    const mark = entry.kind === 'scan' ? '◉' : entry.kind === 'find' ? '✦' : entry.kind === 'warn' ? '⚠' : '·';
    const color = entry.kind === 'scan' ? '#7dd3fc' : entry.kind === 'find' ? '#fde047' : entry.kind === 'warn' ? '#fca5a5' : '#94a3b8';
    ctx.fillStyle = color;
    const lines = wrapText(ctx, `${mark} ${entry.text}`, 220);
    for (const line of lines.slice(0, 3)) {
      ctx.fillText(line, 1026, ly);
      ly += 16;
    }
    ly += 4;
    if (ly > 300) break;
  }
  if (world.log.entries.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.fillText('Nothing found yet — go scan a planet.', 1026, 104);
  }

  // Hint line under the top bar.
  ctx.font = FONT_HUD;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  const hint = world.status === 'playing' ? hintText(world) : '';
  if (hint) ctx.fillText(hint, w / 2, 66);

  // Minimap (bottom-right).
  const mapX = 1064;
  const mapY = 636;
  const mapW = 204;
  const mapH = 142;
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  roundRect(ctx, mapX - 6, mapY - 6, mapW + 12, mapH + 12, 8);
  ctx.fill();
  const sx = (x) => mapX + (x / 4200) * mapW;
  const sy = (y) => mapY + (y / 2800) * mapH;
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(sx(2100), sy(1400), 3, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of world.planets) {
    ctx.fillStyle = planet.scanned ? planet.color : '#475569';
    ctx.beginPath();
    ctx.arc(sx(planet.x), sy(planet.y), planet.scanned ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(sx(world.station.x) - 3, sy(world.station.y) - 3, 6, 6);
  ctx.fillStyle = '#c4b5fd';
  ctx.beginPath();
  ctx.arc(sx(world.anomaly.x), sy(world.anomaly.y), 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(ship.x), sy(ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    sx(world.camera.x), sy(world.camera.y),
    (VIEW.width / 4200) * mapW, (VIEW.height / 2800) * mapH,
  );
  ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('VELA REACH', mapX, mapY - 10);

  // Controls hint (bottom-left).
  ctx.font = FONT_HUD;
  ctx.fillStyle = 'rgba(203,213,225,0.75)';
  ctx.fillText('WASD / arrows thrust · Click to navigate · E scan · Space mine · P pause · M mute', 14, 786);
}

function hintText(world) {
  if (world.surveyed < 6) {
    if (world.ship.fuel < 30) return 'Fuel low — return to Helios Station to refuel.';
    return 'Click a planet to fly there, press E in range to scan it.';
  }
  return 'All planets surveyed — fly to THE ANOMALY to complete the expedition.';
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(3,5,12,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,12,26,0.92)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** The title screen: the game's name, story, controls and launch prompt. */
export function drawTitle(ctx, world, bestSurvey) {
  drawWorld(ctx, world);
  drawHUD(ctx, world);
  overlay(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('D E E P   S P A C E   E X P E D I T I O N', VIEW.width / 2, 168);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = FONT_TITLE;
  ctx.fillText('STARFALL SURVEY', VIEW.width / 2, 240);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = FONT_SUB;
  ctx.fillText('Chart the unmapped Vela Reach. Scan six planets. Reach the Anomaly.', VIEW.width / 2, 282);
  ctx.font = FONT_HUD;
  ctx.fillStyle = '#94a3b8';
  const lines = [
    'WASD / arrows — thrust    ·    Click — autopilot to a destination',
    'E — scan a planet in range    ·    Space — mine a resource asteroid',
    'Dock at Helios Station to refuel and repair    ·    P pause    ·    M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 330 + i * 26));
  if (bestSurvey > 0) {
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`Best survey this session: ${bestSurvey}/6 planets`, VIEW.width / 2, 428);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 486);
  ctx.globalAlpha = 1;
}

/** The pause overlay. */
export function drawPaused(ctx) {
  overlay(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 380);
  ctx.fillStyle = '#94a3b8';
  ctx.font = FONT_SUB;
  ctx.fillText('Press P to keep flying', VIEW.width / 2, 424);
}

/** The mission-complete debrief: stats and the expedition's log. */
export function drawComplete(ctx, world) {
  drawWorld(ctx, world);
  drawHUD(ctx, world);
  overlay(ctx, 0.6);
  panel(ctx, 330, 130, 620, 540);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#86efac';
  ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EXPEDITION COMPLETE', VIEW.width / 2, 196);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = FONT_SUB;
  ctx.fillText('The Anomaly answered. The Vela Reach is charted.', VIEW.width / 2, 232);
  const mins = Math.floor(world.time / 60);
  const secs = Math.floor(world.time % 60);
  const stats = [
    ['TIME', `${mins}:${String(secs).padStart(2, '0')}`],
    ['PLANETS SURVEYED', `${world.surveyed} / 6`],
    ['HELIUM-3', `${world.resources.he3}`],
    ['TITANIUM', `${world.resources.titanium}`],
    ['CRYSTALS', `${world.resources.crystal}`],
    ['SURVEY DATA', `${world.resources.data}`],
    ['HULL LEFT', `${Math.round(world.ship.hull)}%`],
    ['FUEL LEFT', `${Math.round(world.ship.fuel)}%`],
    ['FINAL SCORE', `${world.score}`],
  ];
  ctx.font = FONT_BIG;
  let y = 276;
  for (const [label, value] of stats) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(label, 380, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(value, 900, y);
    y += 28;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW.width / 2, 628);
  ctx.globalAlpha = 1;
}

/** The mission-failed screen: what went wrong and the run's numbers. */
export function drawFailed(ctx, world) {
  drawWorld(ctx, world);
  drawHUD(ctx, world);
  overlay(ctx, 0.62);
  panel(ctx, 360, 190, 560, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('MISSION FAILED', VIEW.width / 2, 258);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = FONT_SUB;
  ctx.fillText(
    world.lostReason === 'fuel'
      ? 'Out of fuel, adrift far from home.'
      : 'Hull integrity lost in the asteroid belts.',
    VIEW.width / 2, 298,
  );
  ctx.font = FONT_BIG;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`Planets surveyed: ${world.surveyed} / 6    ·    Survey data: ${world.resources.data}`, VIEW.width / 2, 352);
  ctx.fillText(`Helium-3: ${world.resources.he3}    Titanium: ${world.resources.titanium}    Crystals: ${world.resources.crystal}`, VIEW.width / 2, 384);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS R TO TRY AGAIN', VIEW.width / 2, 452);
  ctx.globalAlpha = 1;
}
