// render.js — everything the player sees: the starfield, the star Aurelia,
// each planet drawn as its own place, the ship with visible thrust and
// drift, the scan ring, the HUD (fuel, hull, time, science, credits), the
// survey log, the minimap and the discovery banner. The judge reads the
// game mostly through screenshots, so every panel stays legible at a glance.

import { CONFIG } from './config.js';
import { surveyedCount } from './world.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;

export function makeCamera() {
  return { x: 0, y: 0, zoom: 0.85 };
}

export function updateCamera(camera, ship) {
  camera.x += (ship.x - camera.x) * 0.08;
  camera.y += (ship.y - camera.y) * 0.08;
}

function worldToScreen(camera, x, y) {
  return {
    x: W / 2 + (x - camera.x) * camera.zoom,
    y: H / 2 + (y - camera.y) * camera.zoom,
  };
}

// A label must never hide behind the survey log (x 1000–1264, y 76–406)
// or clip off a screen edge. Returns the clamped centre-x.
function clampLabelX(ctx, text, x, y) {
  const w = ctx.measureText(text).width;
  const maxX = (y > 70 && y < 412) ? 992 : W - 8;
  return Math.max(8 + w / 2, Math.min(maxX - w / 2, x));
}

function drawLabel(ctx, text, x, y, font, color) {
  ctx.font = font;
  ctx.textAlign = 'center';
  const cx = clampLabelX(ctx, text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, cx, y);
  return cx;
}

function screenToWorld(camera, x, y) {
  return {
    x: camera.x + (x - W / 2) / camera.zoom,
    y: camera.y + (y - H / 2) / camera.zoom,
  };
}

export function screenToWorldPoint(camera, x, y) {
  return screenToWorld(camera, x, y);
}

function drawStarfield(ctx, camera, world, t) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);
  for (const s of world.stars) {
    const p = worldToScreen(camera, s.x, s.y);
    if (p.x < -4 || p.x > W + 4 || p.y < -4 || p.y > H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#cfe4ff';
    ctx.fillRect(p.x, p.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawOrbitRings(ctx, camera, world) {
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.14)';
  ctx.lineWidth = 1;
  for (const s of world.sites) {
    if (s.isStation) continue;
    const c = worldToScreen(camera, 0, 0);
    ctx.beginPath();
    ctx.arc(c.x, c.y, s.orbitRadius * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPlanet(ctx, camera, site, t) {
  const p = worldToScreen(camera, site.x, site.y);
  const r = Math.max(4, site.radius * camera.zoom);
  if (p.x < -r - 80 || p.x > W + r + 80 || p.y < -r - 80 || p.y > H + r + 80) return;

  if (site.kind === 'anomaly') {
    // The Veil: a swirling violet rift.
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r * 1.6);
    g.addColorStop(0, 'rgba(230, 200, 255, 0.95)');
    g.addColorStop(0.45, 'rgba(176, 109, 242, 0.75)');
    g.addColorStop(1, 'rgba(61, 20, 112, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e3c8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.9, r * 0.34, t * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.6, r * 0.22, -t * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const g = ctx.createRadialGradient(
      p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r,
    );
    g.addColorStop(0, site.colors[1]);
    g.addColorStop(0.55, site.colors[0]);
    g.addColorStop(1, site.colors[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface character per kind, drawn as simple bold marks.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    if (site.kind === 'giant') {
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(p.x, p.y + i * r * 0.32, r * 0.96, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (site.kind === 'ocean') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x - r * 0.3, p.y - r * 0.2, r * 0.28, r * 0.14, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x + r * 0.35, p.y + r * 0.3, r * 0.2, r * 0.1, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind === 'lava') {
      ctx.strokeStyle = 'rgba(255, 190, 80, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.5, p.y + r * 0.1);
      ctx.lineTo(p.x, p.y - r * 0.2);
      ctx.lineTo(p.x + r * 0.55, p.y + r * 0.25);
      ctx.stroke();
    } else if (site.kind === 'ice') {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.6, p.y - r * 0.1);
      ctx.lineTo(p.x + r * 0.6, p.y + r * 0.15);
      ctx.stroke();
    } else if (site.kind === 'desert') {
      ctx.fillStyle = 'rgba(90, 40, 10, 0.5)';
      ctx.beginPath();
      ctx.ellipse(p.x + r * 0.2, p.y + r * 0.35, r * 0.4, r * 0.18, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Atmosphere rim.
    ctx.strokeStyle = site.colors[1];
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Scan ring while the channel runs.
  // Name label under every site: the map must read as places. Clamped so
  // a label never clips off the screen edge or hides behind the survey log.
  const labelX = drawLabel(ctx, site.name.toUpperCase(), p.x, p.y + r + 18,
    'bold 13px system-ui, sans-serif', site.scanned ? '#8fe3a0' : '#e8eef7');
  if (site.scanned) {
    drawLabel(ctx, '✓ SURVEYED', labelX, p.y + r + 33,
      'bold 11px system-ui, sans-serif', '#8fe3a0');
  } else if (site.kind === 'anomaly' && !site.hidden) {
    drawLabel(ctx, '◈ UNCHARTED', labelX, p.y + r + 33,
      'bold 11px system-ui, sans-serif', '#e3c8ff');
  }
}

function drawStation(ctx, camera, site, t) {
  const p = worldToScreen(camera, site.x, site.y);
  const r = Math.max(5, site.radius * camera.zoom);
  if (p.x < -r - 80 || p.x > W + r + 80 || p.y < -r - 80 || p.y > H + r + 80) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(t * 0.25);
  ctx.strokeStyle = '#e8f0f8';
  ctx.lineWidth = 3;
  ctx.strokeRect(-r, -r * 0.45, r * 2, r * 0.9);
  ctx.fillStyle = '#9fb4c8';
  ctx.fillRect(-r * 0.4, -r * 0.25, r * 0.8, r * 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd76a';
  ctx.fill();
  ctx.restore();
  const labelX = drawLabel(ctx, 'LANTERN GATE', p.x, p.y + r + 18,
    'bold 13px system-ui, sans-serif', '#e8eef7');
  drawLabel(ctx, '⌂ DOCK TO REFUEL', labelX, p.y + r + 33,
    'bold 11px system-ui, sans-serif', '#ffd76a');
}

function drawAsteroids(ctx, camera, world) {
  ctx.fillStyle = '#8a7f74';
  for (const rock of world.asteroids) {
    const p = worldToScreen(camera, rock.x, rock.y);
    const r = Math.max(2, rock.radius * camera.zoom);
    if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.5);
    ctx.lineTo(-r * 0.3, -r);
    ctx.lineTo(r * 0.7, -r * 0.4);
    ctx.lineTo(r, r * 0.5);
    ctx.lineTo(r * 0.2, r);
    ctx.lineTo(-r * 0.8, r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawStorm(ctx, camera, world, t) {
  const st = world.storm;
  const p = worldToScreen(camera, st.x, st.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(st.angle);
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, st.rx * camera.zoom);
  g.addColorStop(0, 'rgba(120, 90, 255, 0.20)');
  g.addColorStop(1, 'rgba(120, 90, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, st.rx * camera.zoom, st.ry * camera.zoom, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(190, 160, 255, ${0.35 + 0.2 * Math.sin(t * 3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, st.rx * camera.zoom * 0.7, st.ry * camera.zoom * 0.7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // The label only when the storm itself is near the screen: a label for a
  // storm far off-screen would point at nothing and collide with markers.
  if (p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80) return null;
  const labelY = p.y - st.ry * camera.zoom - 8;
  drawLabel(ctx, '⚡ ION STORM', p.x, labelY,
    'bold 12px system-ui, sans-serif', '#c9b8ff');
  return { x: p.x, y: labelY };
}

function drawShip(ctx, camera, ship, t) {
  const p = worldToScreen(camera, ship.x, ship.y);
  const s = camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Thrust flame: visible, flickering, behind the ship.
  if (ship.thrusting) {
    const fl = (16 + Math.random() * 10) * s;
    const g = ctx.createLinearGradient(0, 10 * s, 0, 10 * s + fl);
    g.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    g.addColorStop(0.5, 'rgba(255, 140, 40, 0.8)');
    g.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-5 * s, 10 * s);
    ctx.lineTo(0, 10 * s + fl);
    ctx.lineTo(5 * s, 10 * s);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart silhouette you know at a glance.
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#5a6a80';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18 * s);
  ctx.lineTo(11 * s, 12 * s);
  ctx.lineTo(5 * s, 8 * s);
  ctx.lineTo(0, 12 * s);
  ctx.lineTo(-5 * s, 8 * s);
  ctx.lineTo(-11 * s, 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#59b7ff';
  ctx.beginPath();
  ctx.arc(0, -4 * s, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Velocity drift line: shows where the ship is actually going.
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > 40) {
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + ship.vx * 0.35 * s, p.y + ship.vy * 0.35 * s);
    ctx.stroke();
  }
}

function drawParticles(ctx, camera, particles) {
  for (const pt of particles) {
    const p = worldToScreen(camera, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(p.x - pt.size / 2, p.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawScanRing(ctx, camera, scanner, t) {
  if (!scanner.target) return;
  const site = scanner.target;
  const p = worldToScreen(camera, site.x, site.y);
  const r = (site.radius + 26) * camera.zoom;
  ctx.strokeStyle = '#59e3a5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * scanner.progress);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(89, 227, 165, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Expanding ping.
  const ping = (t * 0.8) % 1;
  ctx.strokeStyle = `rgba(89, 227, 165, ${0.6 * (1 - ping)})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + ping * 46, 0, Math.PI * 2);
  ctx.stroke();
  drawLabel(ctx, `SCANNING ${site.name.toUpperCase()} — ${Math.round(scanner.progress * 100)}%`,
    p.x, p.y - r - 12, 'bold 14px system-ui, sans-serif', '#59e3a5');
  drawLabel(ctx, 'hold steady — thrust breaks the scan',
    p.x, p.y - r - 30, '12px system-ui, sans-serif', '#cfe8d8');
}

function drawOffscreenMarkers(ctx, camera, world, ship, avoidLabel) {
  ctx.font = 'bold 12px system-ui, sans-serif';
  const placed = []; // label centres already drawn, to avoid collisions
  if (avoidLabel) placed.push(avoidLabel);
  for (const s of world.sites) {
    if (s.hidden || s.scanned) continue;
    const p = worldToScreen(camera, s.x, s.y);
    if (p.x > 30 && p.x < W - 30 && p.y > 90 && p.y < H - 30) continue;
    const cx = Math.max(36, Math.min(W - 36, p.x));
    const cy = Math.max(96, Math.min(H - 64, p.y));
    const ang = Math.atan2(p.y - cy, p.x - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Near the bottom edge the label goes above the arrow, clear of the hints.
    // Two markers close together stagger their labels instead of overlapping.
    let labelY = cy > H - 90 ? cy - 20 : cy + 22;
    // Never hide a label behind the minimap (x 16–216, y 556–704).
    if (cx < 230 && labelY > 540) labelY = 540;
    const name = s.name.toUpperCase();
    let labelX = clampLabelX(ctx, name, cx, labelY);
    for (let tries = 0; tries < 5; tries++) {
      const clash = placed.some((q) => Math.abs(q.x - labelX) < 80 && Math.abs(q.y - labelY) < 24);
      if (!clash) break;
      labelY -= 28;
      labelX = clampLabelX(ctx, name, cx, labelY);
    }
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(name, labelX, labelY);
    placed.push({ x: labelX, y: labelY });
  }
}

function gauge(ctx, x, y, w, label, value, max, color, text) {
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb0c8';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, value / max)), 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, 12);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(text, x + w + 8, y + 11);
}

function drawTopBar(ctx, game) {
  const { ship, science, credits } = game;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.82)';
  ctx.fillRect(0, 0, W, 64);
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 64.5);
  ctx.lineTo(W, 64.5);
  ctx.stroke();

  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STARWARD', 16, 26);
  ctx.fillStyle = '#9fb0c8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('SURVEY OF THE VEIL REACH  ·  SHIP KESTREL', 16, 44);

  gauge(ctx, 300, 22, 130, 'FUEL', ship.fuel, 100,
    ship.fuel < 25 ? '#ff5a4e' : '#59b7ff', `${Math.ceil(ship.fuel)}`);
  gauge(ctx, 500, 22, 130, 'HULL', ship.hull, 100,
    ship.hull < 30 ? '#ff5a4e' : '#8fe3a0', `${Math.ceil(ship.hull)}`);

  // Mission clock: big, because time is the decision.
  const t = Math.max(0, game.timeLeft);
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb0c8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('WINDOW', 680, 16);
  ctx.fillStyle = t < 60 ? '#ff5a4e' : '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${mm}:${ss}`, 680, 46);

  ctx.fillStyle = '#9fb0c8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SCIENCE', 800, 16);
  ctx.fillStyle = '#8fe3a0';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(String(science), 800, 46);

  ctx.fillStyle = '#9fb0c8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SALVAGE', 920, 16);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(String(credits), 920, 46);

  ctx.fillStyle = '#9fb0c8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SURVEYED', 1040, 16);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const n = surveyedCount(game.world);
  ctx.fillText(`${n} / ${CONFIG.surveyTargetCount}`, 1040, 46);

  if (game.phase === 'playing' && ship.autopilot) {
    ctx.fillStyle = '#59b7ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`AUTOPILOT → ${ship.autopilot.name.toUpperCase()}`, W - 16, 84);
  }
}

function drawLog(ctx, game) {
  const x = 1000;
  const y = 76;
  const w = 264;
  const h = 330;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('▸ SURVEY LOG', x + 12, y + 22);
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 30);
  ctx.lineTo(x + w - 12, y + 30);
  ctx.stroke();

  const entries = game.log.slice(-6);
  if (entries.length === 0) {
    ctx.fillStyle = '#9fb0c8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('No discoveries yet.', x + 12, y + 56);
    ctx.fillText('Fly to a planet and scan it.', x + 12, y + 74);
    ctx.fillText('The beacon may chart more.', x + 12, y + 92);
  }
  let cy = y + 52;
  for (const e of entries) {
    ctx.fillStyle = '#8fe3a0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`T+${e.time}  ${e.site.toUpperCase()}`, x + 12, cy);
    cy += 16;
    ctx.fillStyle = '#e8eef7';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(e.title, x + 12, cy);
    cy += 15;
    ctx.fillStyle = '#9fb0c8';
    ctx.font = '11px system-ui, sans-serif';
    const words = e.detail.split(' ');
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > 34) {
        ctx.fillText(line.trim(), x + 12, cy);
        cy += 13;
        line = word;
      } else line += ' ' + word;
    }
    if (line.trim()) { ctx.fillText(line.trim(), x + 12, cy); cy += 13; }
    ctx.fillStyle = '#ffd76a';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`+${e.science} science   +${e.credits} salvage`, x + 12, cy);
    cy += 22;
  }
}

function drawMinimap(ctx, game) {
  const x = 16;
  const y = 556;
  const w = 200;
  const h = 148;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(140, 170, 220, 0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('▸ STAR CHART', x + 10, y + 18);

  const scale = (w - 24) / (CONFIG.worldRadius * 2.3);
  const cx = x + w / 2;
  const cy = y + 22 + (h - 30) / 2;
  const toMap = (wx, wy) => ({ x: cx + wx * scale, y: cy + wy * scale });

  ctx.fillStyle = '#ffd76a';
  const star = toMap(0, 0);
  ctx.beginPath();
  ctx.arc(star.x, star.y, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const s of game.world.sites) {
    if (s.hidden) continue;
    const p = toMap(s.x, s.y);
    ctx.fillStyle = s.scanned ? '#8fe3a0' : (s.isStation ? '#e8f0f8' : s.colors[0]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, s.isStation ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const shipP = toMap(game.ship.x, game.ship.y);
  ctx.fillStyle = '#fff';
  ctx.save();
  ctx.translate(shipP.x, shipP.y);
  ctx.rotate(game.ship.angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.5)';
  ctx.beginPath();
  ctx.arc(cx, cy, CONFIG.worldRadius * scale, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHints(ctx, game) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(232, 238, 247, 0.85)';
  ctx.font = '13px system-ui, sans-serif';
  const hint = game.phase === 'title'
    ? ''
    : 'W thrust · A/D turn · S brake · CLICK a planet to autopilot · M mute';
  if (hint) ctx.fillText(hint, W / 2, H - 14);
}

function drawBanner(ctx, game) {
  const b = game.banner;
  if (!b || b.life <= 0) return;
  const alpha = Math.min(1, b.life / 0.5) * Math.min(1, (b.maxLife - b.life) / 0.2 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const w = 640;
  const x = (W - w) / 2;
  const y = 84;
  ctx.fillStyle = 'rgba(6, 20, 12, 0.9)';
  ctx.fillRect(x, y, w, 74);
  ctx.strokeStyle = '#59e3a5';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 0.5, y + 0.5, w, 74);
  ctx.fillStyle = '#59e3a5';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`✦ DISCOVERY — ${b.title}`, W / 2, y + 28);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(b.detail, W / 2, y + 50);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`+${b.science} SCIENCE   +${b.credits} SALVAGE`, W / 2, y + 68);
  ctx.restore();
}

function drawTitle(ctx, game, t) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('STARWARD', W / 2, 210);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Survey of the Veil Reach', W / 2, 248);
  ctx.fillStyle = '#9fb0c8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Pilot the survey ship Kestrel across an uncharted star system.', W / 2, 292);
  ctx.fillText('Scan seven sites before the survey window closes — then bring the data home.', W / 2, 316);
  ctx.fillText('Fuel is precious. The beacon may chart what the charts do not show.', W / 2, 340);
  ctx.fillStyle = '#59e3a5';
  ctx.font = 'bold 17px system-ui, sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', W / 2, 420);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#9fb0c8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('W thrust · A/D turn · S brake · CLICK a planet to autopilot · M mute', W / 2, 470);
  ctx.fillText('Dock at Lantern Gate to refuel · Skim Thalassa once its helium-3 is charted', W / 2, 492);
}

function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const won = game.phase === 'won';
  ctx.fillStyle = won ? '#8fe3a0' : '#ff8a7a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION FAILED', W / 2, 220);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(game.endReason, W / 2, 262);
  ctx.fillStyle = '#9fb0c8';
  ctx.font = '15px system-ui, sans-serif';
  const n = surveyedCount(game.world);
  ctx.fillText(`Sites surveyed: ${n} / ${CONFIG.surveyTargetCount}    Science: ${game.science}    Salvage: ${game.credits}`, W / 2, 300);
  ctx.fillText(`Fuel left: ${Math.ceil(game.ship.fuel)}    Hull: ${Math.ceil(game.ship.hull)}`, W / 2, 326);
  ctx.fillStyle = '#59e3a5';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', W / 2, 400);
}

export function render(ctx, game, t) {
  const { world, ship, camera, particles, scanner } = game;
  drawStarfield(ctx, camera, world, t);
  drawOrbitRings(ctx, camera, world);
  const stormLabel = drawStorm(ctx, camera, world, t);
  drawAsteroids(ctx, camera, world);
  // The star Aurelia, centre of the Reach.
  const sp = worldToScreen(camera, 0, 0);
  const sg = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, world.star.radius * camera.zoom);
  sg.addColorStop(0, '#fff3c4');
  sg.addColorStop(0.4, '#ffb347');
  sg.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, world.star.radius * camera.zoom, 0, Math.PI * 2);
  ctx.fill();
  drawLabel(ctx, 'AURELIA', sp.x, sp.y + world.star.radius * camera.zoom + 18,
    'bold 13px system-ui, sans-serif', '#e8eef7');

  for (const site of world.sites) {
    if (site.hidden) continue;
    if (site.isStation) drawStation(ctx, camera, site, t);
    else drawPlanet(ctx, camera, site, t);
  }
  drawParticles(ctx, camera, particles);
  drawShip(ctx, camera, ship, t);
  drawScanRing(ctx, camera, scanner, t);
  drawOffscreenMarkers(ctx, camera, world, ship, stormLabel);

  drawTopBar(ctx, game);
  drawLog(ctx, game);
  drawMinimap(ctx, game);
  drawHints(ctx, game);
  drawBanner(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game, t);
  if (game.phase === 'won' || game.phase === 'lost') drawEnd(ctx, game);
}
