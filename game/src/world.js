// world.js — builds the Veil Reach: one star, five planets, a station, a
// hidden anomaly, asteroid belts and a wandering ion storm. Everything is
// placed from a seed, so the map is the same every run of that seed.

import { CONFIG } from './config.js';
import { mulberry32, range } from './random.js';

// What a scan of each site finds, and what it changes about the next move.
export const DISCOVERIES = {
  pelagia: {
    title: 'LIVING OCEAN',
    detail: 'Microbial mats bloom under Pelagia’s ice — first life found in the Reach.',
    science: 120, credits: 40,
  },
  ferrum: {
    title: 'CRYSTAL CAVES',
    detail: 'Ferrum’s canyons glitter with resonator crystals, worth a fortune back home.',
    science: 70, credits: 140,
  },
  thalassa: {
    title: 'HELIUM-3 CLOUDS',
    detail: 'Thalassa’s upper clouds are rich in helium-3. Skim here to refuel in the field.',
    science: 90, credits: 30, unlocksSkim: true,
  },
  vesper: {
    title: 'DERELICT ARK',
    detail: 'A silent ark-ship, dead a thousand years, its star charts still warm.',
    science: 200, credits: 60,
  },
  cinder: {
    title: 'MAGMA VENTS',
    detail: 'Cinder breathes fire — vent readings rewrite the geology textbooks.',
    science: 100, credits: 20,
  },
  beacon: {
    title: 'OLD BEACON',
    detail: 'The beacon wakes and points outward: something waits past the rim. The Veil Anomaly is now charted.',
    science: 50, credits: 0, revealsAnomaly: true,
  },
  veil: {
    title: 'THE VEIL ANOMALY',
    detail: 'A doorway that is not a doorway. Survey complete — bring the data home to Lantern Gate.',
    science: 300, credits: 100,
  },
};

function makePlanet(id, name, kind, orbitRadius, orbitAngle, orbitSpeed, radius, colors, blurb) {
  return {
    id, name, kind, orbitRadius, orbitAngle, orbitSpeed, radius, colors, blurb,
    x: 0, y: 0, scanned: false, hidden: false, isStation: false,
  };
}

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const planets = [
    makePlanet('pelagia', 'Pelagia', 'ocean', 720, 0.6, 0.020, 54,
      ['#2e7fd9', '#7ec8f2', '#123a6b'], 'Ocean world, ice-capped'),
    makePlanet('ferrum', 'Ferrum', 'desert', 1120, 2.4, 0.014, 46,
      ['#c96a2e', '#e8a35c', '#6b2f12'], 'Rust desert, crystal canyons'),
    makePlanet('thalassa', 'Thalassa', 'giant', 1620, 4.1, 0.010, 92,
      ['#d8b25c', '#f2dd9e', '#8a6a2a'], 'Gas giant, helium-3 clouds'),
    makePlanet('vesper', 'Vesper', 'ice', 2120, 5.5, 0.008, 48,
      ['#bfe3f2', '#ffffff', '#5f8fa8'], 'Ice world, derelict ark'),
    makePlanet('cinder', 'Cinder', 'lava', 2620, 1.2, 0.006, 58,
      ['#e2481e', '#ffb347', '#4a0f02'], 'Lava world, magma vents'),
  ];

  // The Old Beacon drifts on its own slow orbit between Ferrum and Thalassa.
  const beacon = {
    id: 'beacon', name: 'Old Beacon', kind: 'beacon', orbitRadius: 1380,
    orbitAngle: 3.3, orbitSpeed: 0.012, radius: 20,
    colors: ['#ffd76a', '#fff3c4', '#8a6a10'], blurb: 'Silent signal, centuries old',
    x: 0, y: 0, scanned: false, hidden: false, isStation: false,
  };

  // The Veil Anomaly sits past the rim, uncharted until the beacon wakes.
  const veil = {
    id: 'veil', name: 'Veil Anomaly', kind: 'anomaly', orbitRadius: 3220,
    orbitAngle: 5.9, orbitSpeed: 0.004, radius: 64,
    colors: ['#b06df2', '#e3c8ff', '#3d1470'], blurb: '??? — uncharted',
    x: 0, y: 0, scanned: false, hidden: true, isStation: false,
  };

  // Lantern Gate, home station, parked on a fixed bearing from the star.
  const station = {
    id: 'station', name: 'Lantern Gate', kind: 'station', orbitRadius: 430,
    orbitAngle: 2.0, orbitSpeed: 0.0, radius: 34,
    colors: ['#9fb4c8', '#e8f0f8', '#3a4a5a'], blurb: 'Home base — dock to refuel',
    x: 0, y: 0, scanned: false, hidden: false, isStation: true,
  };

  const sites = [...planets, beacon, veil, station];

  // Asteroid belts: two rings of drifting rock between the inner and outer Reach.
  const asteroids = [];
  for (const belt of [{ r: 900, n: 42 }, { r: 2380, n: 56 }]) {
    for (let i = 0; i < belt.n; i++) {
      const a = range(rng, 0, Math.PI * 2);
      const rr = belt.r + range(rng, -70, 70);
      asteroids.push({
        x: Math.cos(a) * rr, y: Math.sin(a) * rr,
        radius: range(rng, 6, 16), spin: range(rng, -0.6, 0.6),
        angle: range(rng, 0, Math.PI * 2), drift: range(rng, -6, 6),
      });
    }
  }

  // Background stars for the canvas, fixed in world space.
  const stars = [];
  for (let i = 0; i < CONFIG.starCount; i++) {
    const a = range(rng, 0, Math.PI * 2);
    const rr = Math.sqrt(rng()) * CONFIG.worldRadius * 1.15;
    stars.push({
      x: Math.cos(a) * rr, y: Math.sin(a) * rr,
      size: range(rng, 0.6, 2.2), twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }

  const world = {
    seed,
    star: { x: 0, y: 0, radius: 170, name: 'Aurelia' },
    sites,
    asteroids,
    stars,
    storm: {
      x: 1500, y: -900, rx: 320, ry: 210, angle: 0.4,
      vx: 14, vy: 9, // it wanders, so no route stays safe forever
    },
    time: 0,
  };
  updateWorld(world, 0);
  return world;
}

export function updateWorld(world, dt) {
  world.time += dt;
  for (const s of world.sites) {
    const a = s.orbitAngle + s.orbitSpeed * world.time;
    s.x = Math.cos(a) * s.orbitRadius;
    s.y = Math.sin(a) * s.orbitRadius;
  }
  for (const rock of world.asteroids) {
    rock.angle += rock.spin * dt;
    rock.x += Math.cos(rock.angle) * rock.drift * dt * 0.1;
    rock.y += Math.sin(rock.angle) * rock.drift * dt * 0.1;
  }
  // The storm drifts and bounces off the rim of the Reach.
  const st = world.storm;
  st.x += st.vx * dt;
  st.y += st.vy * dt;
  if (Math.abs(st.x) > 2400) st.vx *= -1;
  if (Math.abs(st.y) > 2400) st.vy *= -1;
}

export function siteById(world, id) {
  return world.sites.find((s) => s.id === id);
}

export function surveyedCount(world) {
  return world.sites.filter((s) => s.scanned).length;
}

export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.sites) {
    if (s.hidden || s.isStation) continue; // home base is not a survey target
    const d = Math.hypot(s.x - x, s.y - y) - s.radius;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}
