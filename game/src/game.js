// game.js — the mission itself: state machine, clock, collisions, hazards,
// the survey log, win and lose, and the deterministic ?shot= presets the
// screenshots are taken from. One Game owns the world, the ship, the
// scanner, the particles and the score.

import { CONFIG } from './config.js';
import { buildWorld, updateWorld, surveyedCount, siteById, DISCOVERIES } from './world.js';
import { makeShip, updateShip, useEmergencyReserve, speedOf } from './ship.js';
import { makeScanner, updateScanner, dockedAtStation, skimmingGiant } from './scan.js';
import { makeAudio, ensureAudio, setThrustSound, playScanPing, playDiscovery, playAlarm, playClick, playDock } from './audio.js';
import { makeInput, bindInput, consumePress, endFrameInput } from './input.js';
import { makeCamera, updateCamera, render, screenToWorldPoint } from './render.js';
import { hashSeed } from './random.js';

export function makeGame(canvas, query) {
  const seedText = query.get('seed') || 'veil-7';
  const seed = hashSeed(seedText);
  const world = buildWorld(seed);
  const station = siteById(world, 'station');
  const ship = makeShip(station.x + 120, station.y + 60);
  const game = {
    canvas,
    world,
    ship,
    scanner: makeScanner(),
    input: makeInput(),
    audio: makeAudio(),
    camera: makeCamera(),
    particles: [],
    log: [],
    science: 0,
    credits: 0,
    timeLeft: CONFIG.missionSeconds,
    elapsed: 0,
    phase: 'title', // title | playing | won | lost
    endReason: '',
    banner: null,
    flash: null, // { text, life } small toast under the top bar
    flashLife: 0,
    shot: query.get('shot') || null,
    alarmCooldown: 0,
    won: false,
  };
  bindInput(game.input, canvas, () => ensureAudio(game.audio));
  if (game.shot) applyShotPreset(game, game.shot);
  return game;
}

// Deterministic setups for the screenshots: same seed, same scripted
// minutes of play, so each shot is a real render of a real state.
function applyShotPreset(game, shot) {
  const { world, ship } = game;
  game.phase = 'playing';
  const pelagia = siteById(world, 'pelagia');
  const ferrum = siteById(world, 'ferrum');
  const thalassa = siteById(world, 'thalassa');
  const beacon = siteById(world, 'beacon');
  const station = siteById(world, 'station');

  if (shot === 'cover') {
    // Mid-mission: three sites surveyed, Kestrel burning toward the banded
    // gas giant Thalassa, close enough that planet and ship share the frame.
    fakeDiscovery(game, pelagia, 132);
    fakeDiscovery(game, ferrum, 268);
    fakeDiscovery(game, beacon, 355);
    ship.x = thalassa.x - 380;
    ship.y = thalassa.y - 220;
    ship.vx = 190;
    ship.vy = 110;
    ship.angle = Math.atan2(thalassa.y - ship.y, thalassa.x - ship.x);
    ship.thrusting = true;
    ship.fuel = 61;
    game.timeLeft = 412;
    game.camera.x = thalassa.x - 180;
    game.camera.y = thalassa.y - 110;
    game.camera.zoom = 0.8;
    spawnThrustParticles(game, 26);
  } else if (shot === 'scan') {
    // Channel in progress on Vesper: the scan ring answers.
    fakeDiscovery(game, pelagia, 132);
    fakeDiscovery(game, ferrum, 268);
    const vesper = siteById(world, 'vesper');
    ship.x = vesper.x + vesper.radius + 120;
    ship.y = vesper.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(vesper.y - ship.y, vesper.x - ship.x);
    ship.fuel = 74;
    game.timeLeft = 388;
    game.scanner.target = vesper;
    game.scanner.progress = 0.62;
    game.camera.x = (ship.x + vesper.x) / 2;
    game.camera.y = (ship.y + vesper.y) / 2;
    spawnThrustParticles(game, 8);
  } else if (shot === 'discovery') {
    // The moment the beacon wakes: banner up, log full, anomaly charted.
    fakeDiscovery(game, pelagia, 132);
    fakeDiscovery(game, ferrum, 268);
    fakeDiscovery(game, thalassa, 301);
    fakeDiscovery(game, beacon, 355);
    ship.x = beacon.x + 150;
    ship.y = beacon.y - 60;
    ship.vx = 24;
    ship.vy = -12;
    ship.angle = Math.atan2(beacon.y - ship.y, beacon.x - ship.x);
    ship.fuel = 58;
    game.timeLeft = 341;
    game.banner = {
      title: 'OLD BEACON',
      detail: 'The beacon wakes and points outward: something waits past the rim.',
      science: 50, credits: 0, life: 4.5, maxLife: 5, // faded in: full opacity
    };
    game.camera.x = ship.x;
    game.camera.y = ship.y;
    spawnBurstParticles(game, beacon.x, beacon.y, '#ffd76a', 40);
  } else if (shot === 'map') {
    // Late mission: zoomed out, most of the Reach charted, Kestrel homebound.
    fakeDiscovery(game, pelagia, 132);
    fakeDiscovery(game, ferrum, 268);
    fakeDiscovery(game, thalassa, 301);
    fakeDiscovery(game, siteById(world, 'vesper'), 410);
    fakeDiscovery(game, siteById(world, 'cinder'), 455);
    fakeDiscovery(game, beacon, 355);
    const veil = siteById(world, 'veil');
    veil.hidden = false;
    ship.x = station.x + 260;
    ship.y = station.y + 140;
    ship.vx = -120;
    ship.vy = -60;
    ship.angle = Math.atan2(station.y - ship.y, station.x - ship.x);
    ship.fuel = 44;
    game.timeLeft = 96;
    game.camera.x = 0;
    game.camera.y = 0;
    game.camera.zoom = 0.42;
    game.flash = 'RETURN TO LANTERN GATE — SURVEY WINDOW CLOSING';
    game.flashLife = 5;
  }
}

function fakeDiscovery(game, site, elapsedSec) {
  if (!site || site.scanned) return;
  site.scanned = true;
  recordDiscovery(game, site, elapsedSec);
}

function recordDiscovery(game, site, elapsedSec) {
  const table = DISCOVERIES[site.id];
  const entry = {
    time: formatElapsed(elapsedSec),
    site: site.name,
    title: table.title,
    detail: table.detail,
    science: table.science,
    credits: table.credits,
  };
  game.log.push(entry);
  game.science += table.science;
  game.credits += table.credits;
  if (table.revealsAnomaly) {
    const veil = siteById(game.world, 'veil');
    if (veil) veil.hidden = false;
  }
}

export function formatElapsed(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

function spawnThrustParticles(game, n) {
  const { ship } = game;
  for (let i = 0; i < n; i++) {
    const back = 14 + i * 1.5;
    game.particles.push({
      x: ship.x - Math.cos(ship.angle) * back + (Math.random() - 0.5) * 8,
      y: ship.y - Math.sin(ship.angle) * back + (Math.random() - 0.5) * 8,
      vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
      size: 2 + Math.random() * 2, color: i % 3 ? '#ffb347' : '#ffe9a8',
    });
  }
}

function spawnBurstParticles(game, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 140;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.8 + Math.random() * 0.6, maxLife: 1.4,
      size: 2 + Math.random() * 3, color,
    });
  }
}

function updateParticles(game, dt) {
  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.98;
    pt.vy *= 0.98;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.particles.length > CONFIG.particleCap) {
    game.particles.splice(0, game.particles.length - CONFIG.particleCap);
  }
}

export function updateGame(game, dt) {
  const { input, ship, world } = game;
  game.alarmCooldown = Math.max(0, game.alarmCooldown - dt);
  if (game.banner) {
    game.banner.life -= dt;
    if (game.banner.life <= 0) game.banner = null;
  }
  if (game.flashLife > 0) game.flashLife -= dt;

  if (consumePress(input, 'KeyM')) {
    game.audio.muted = !game.audio.muted;
    if (game.audio.master) game.audio.master.gain.value = game.audio.muted ? 0 : 0.5;
  }

  if (game.phase === 'title') {
    updateWorld(world, dt);
    updateCamera(game.camera, ship);
    if (consumePress(input, 'Enter') || input.mouse.clicked) {
      game.phase = 'playing';
      playClick(game.audio);
    }
    endFrameInput(input);
    return;
  }

  if (game.phase === 'won' || game.phase === 'lost') {
    updateWorld(world, dt);
    updateParticles(game, dt);
    if (consumePress(input, 'KeyR')) restartGame(game);
    endFrameInput(input);
    return;
  }

  // --- playing ---
  game.elapsed += dt;
  game.timeLeft -= dt;
  updateWorld(world, dt);

  // Mouse: click a site to autopilot; click SCAN hint area does nothing.
  if (input.mouse.clicked) {
    const wp = screenToWorldPoint(game.camera, input.mouse.clickedX, input.mouse.clickedY);
    let best = null;
    let bestD = 90;
    for (const s of world.sites) {
      if (s.hidden) continue;
      const d = Math.hypot(s.x - wp.x, s.y - wp.y);
      if (d < bestD + s.radius) { bestD = d; best = s; }
    }
    if (best) {
      ship.autopilot = best;
      playClick(game.audio);
    } else {
      ship.autopilot = null;
    }
  }

  updateShip(ship, input, dt);
  setThrustSound(game.audio, ship.thrusting);
  if (ship.thrusting && Math.random() < 0.6) spawnThrustParticles(game, 2);

  // Scan channel.
  const event = updateScanner(game.scanner, world, ship, dt, game.log, (site, d) => {
    game.science += d.science;
    game.credits += d.credits;
  });
  if (event && event.type === 'discovered') {
    const entry = game.log[game.log.length - 1];
    if (entry) entry.time = formatElapsed(game.elapsed);
    game.banner = {
      title: event.discovery.title,
      detail: event.discovery.detail,
      science: event.discovery.science,
      credits: event.discovery.credits,
      life: 5, maxLife: 5,
    };
    spawnBurstParticles(game, event.site.x, event.site.y, '#59e3a5', 46);
    playDiscovery(game.audio);
    if (event.site.id === 'veil') {
      game.flash = 'ANOMALY SURVEYED — RETURN TO LANTERN GATE';
      game.flashLife = 6;
    }
  }
  if (game.scanner.target && game.scanner.lastPing > 0.9) {
    game.scanner.lastPing = 0;
    playScanPing(game.audio);
  }

  // Docking refuels; skimming refuels in the field once charted.
  if (dockedAtStation(world, ship)) {
    if (!ship.docked) playDock(game.audio);
    ship.docked = true;
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.fuelRefuelStation * dt);
    if (ship.fuel >= CONFIG.fuelMax - 0.5 && game.flashLife <= 0 && surveyedCount(world) >= CONFIG.surveyTargetCount) {
      game.flash = 'TANK FULL — FILE THE SURVEY TO COMPLETE THE MISSION';
      game.flashLife = 4;
    }
  } else {
    ship.docked = false;
  }
  if (skimmingGiant(world, ship)) {
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.fuelSkimGiant * dt);
    if (Math.random() < 0.2) spawnThrustParticles(game, 1);
  }

  // Hazards: planets are solid — the ship skims off their surface instead
  // of flying through them.
  for (const site of world.sites) {
    if (site.hidden || site.kind === 'anomaly') continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    const minD = site.radius + CONFIG.shipRadius;
    if (d < minD && d > 0.01) {
      const a = Math.atan2(ship.y - site.y, ship.x - site.x);
      ship.x = site.x + Math.cos(a) * minD;
      ship.y = site.y + Math.sin(a) * minD;
      const into = ship.vx * Math.cos(a) + ship.vy * Math.sin(a);
      if (into < 0) {
        ship.vx -= Math.cos(a) * into * 1.6;
        ship.vy -= Math.sin(a) * into * 1.6;
      }
    }
  }
  // Hazards: asteroids, storm, Cinder's heat, the star itself.
  for (const rock of world.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.radius + CONFIG.shipRadius) {
      ship.hull -= CONFIG.asteroidDamage;
      spawnBurstParticles(game, ship.x, ship.y, '#ff8a7a', 18);
      playAlarm(game.audio);
      // Push the ship clear so one rock does not hit every frame.
      const a = Math.atan2(ship.y - rock.y, ship.x - rock.x);
      ship.x = rock.x + Math.cos(a) * (rock.radius + CONFIG.shipRadius + 4);
      ship.y = rock.y + Math.sin(a) * (rock.radius + CONFIG.shipRadius + 4);
      ship.vx = Math.cos(a) * 120;
      ship.vy = Math.sin(a) * 120;
      break;
    }
  }
  const st = world.storm;
  const sdx = (ship.x - st.x) / st.rx;
  const sdy = (ship.y - st.y) / st.ry;
  if (sdx * sdx + sdy * sdy < 1) {
    ship.hull -= CONFIG.stormDamagePerSec * dt;
    ship.fuel = Math.max(0, ship.fuel - 2 * dt);
    if (game.alarmCooldown <= 0) {
      game.alarmCooldown = 2;
      playAlarm(game.audio);
      game.flash = 'ION STORM — SHIELDS STRAINING, FUEL DRAINING';
      game.flashLife = 2;
    }
  }
  const cinder = siteById(world, 'cinder');
  if (cinder && Math.hypot(cinder.x - ship.x, cinder.y - ship.y) - cinder.radius < 60) {
    ship.hull -= CONFIG.cinderDamagePerSec * dt;
  }
  const starD = Math.hypot(ship.x, ship.y);
  if (starD < world.star.radius + 40) {
    ship.hull -= 20 * dt;
    if (game.alarmCooldown <= 0) {
      game.alarmCooldown = 2;
      playAlarm(game.audio);
      game.flash = 'TOO CLOSE TO AURELIA — PULL AWAY';
      game.flashLife = 2;
    }
  }

  // Fuel empty: one emergency reserve, then adrift.
  if (ship.fuel <= 0) {
    if (useEmergencyReserve(ship)) {
      game.flash = 'EMERGENCY RESERVE — 30 FUEL. FIND A STATION.';
      game.flashLife = 5;
      playAlarm(game.audio);
    } else {
      return endGame(game, 'lost', 'Out of fuel, adrift in the dark between the stars.');
    }
  }

  // Win: the anomaly surveyed and the ship docked home.
  const veil = siteById(world, 'veil');
  if (veil && veil.scanned && dockedAtStation(world, ship) && surveyedCount(world) >= 6) {
    return endGame(game, 'won', 'The Veil data is home. The Reach is charted — the Kestrel flies again.');
  }
  if (ship.hull <= 0) {
    return endGame(game, 'lost', 'Hull breach. The Kestrel breaks apart over an uncharted world.');
  }
  if (game.timeLeft <= 0) {
    return endGame(game, 'lost', 'The survey window closed with the data still out there.');
  }

  updateParticles(game, dt);
  updateCamera(game.camera, ship);
  endFrameInput(input);
}

function endGame(game, phase, reason) {
  game.phase = phase;
  game.endReason = reason;
  setThrustSound(game.audio, false);
  if (phase === 'won') playDiscovery(game.audio);
  else playAlarm(game.audio);
}

function restartGame(game) {
  const query = new URLSearchParams(window.location.search);
  const fresh = makeGame(game.canvas, query);
  // Keep the same canvas and input bindings: copy fresh state over.
  Object.keys(fresh).forEach((k) => { game[k] = fresh[k]; });
  game.phase = 'playing';
}

export function drawGame(ctx, game, t) {
  render(ctx, game, t);
  // Flash toast under the top bar.
  if (game.flash && game.flashLife > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.flashLife);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.flash, CONFIG.canvasWidth / 2, 88);
    ctx.restore();
  }
}
