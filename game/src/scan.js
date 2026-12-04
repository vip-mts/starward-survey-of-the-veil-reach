// scan.js — the survey scan: hold near a site, channel the beam, and the
// site answers with a discovery. Moving fast or thrusting breaks the
// channel, so a scan is a commitment. Discoveries change the next move:
// the beacon charts the hidden anomaly, the gas giant unlocks skimming.

import { CONFIG } from './config.js';
import { DISCOVERIES, nearestSite } from './world.js';
import { speedOf } from './ship.js';

export function makeScanner() {
  return {
    target: null, // site being scanned
    progress: 0, // 0..1 of the channel
    lastPing: 0,
  };
}

// Returns an event object when something notable happens, else null.
export function updateScanner(scanner, world, ship, dt, log, onDiscovery) {
  const near = nearestSite(world, ship.x, ship.y, CONFIG.scanRange + 40);
  const inRange = near && !near.scanned;

  if (!inRange) {
    if (scanner.target) {
      const lost = scanner.target;
      const was = scanner.progress;
      scanner.target = null;
      scanner.progress = 0;
      if (was > 0.15) return { type: 'scan-lost', site: lost };
    }
    scanner.target = null;
    scanner.progress = 0;
    return null;
  }

  if (scanner.target !== near) {
    scanner.target = near;
    scanner.progress = 0;
  }

  // A scan needs a steady hand: speed or thrust breaks the channel.
  if (speedOf(ship) > CONFIG.scanDriftBreak || ship.thrusting) {
    scanner.progress = Math.max(0, scanner.progress - dt * 0.8);
    return null;
  }

  scanner.progress += dt / CONFIG.scanSeconds;
  scanner.lastPing += dt;

  if (scanner.progress >= 1) {
    const site = scanner.target;
    scanner.target = null;
    scanner.progress = 0;
    return completeScan(world, site, log, onDiscovery);
  }
  return null;
}

function completeScan(world, site, log, onDiscovery) {
  site.scanned = true;
  const d = DISCOVERIES[site.id];
  const entry = {
    time: null, // filled in by game.js from the mission clock
    site: site.name,
    title: d.title,
    detail: d.detail,
    science: d.science,
    credits: d.credits,
  };
  log.push(entry);
  if (d.revealsAnomaly) {
    const veil = world.sites.find((s) => s.id === 'veil');
    if (veil) veil.hidden = false;
  }
  if (onDiscovery) onDiscovery(site, d);
  return { type: 'discovered', site, discovery: d, entry };
}

// Docking: slow and close to Lantern Gate refuels the tank.
export function dockedAtStation(world, ship) {
  const station = world.sites.find((s) => s.isStation);
  const d = Math.hypot(station.x - ship.x, station.y - ship.y) - station.radius;
  return d < 60 && speedOf(ship) < 45;
}

// Skimming: close to the gas giant after its helium-3 is charted.
export function skimmingGiant(world, ship) {
  const giant = world.sites.find((s) => s.id === 'thalassa');
  if (!giant || !giant.scanned) return false;
  const d = Math.hypot(giant.x - ship.x, giant.y - ship.y) - giant.radius;
  return d < 90 && speedOf(ship) < 120;
}
