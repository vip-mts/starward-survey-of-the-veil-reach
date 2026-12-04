// ship.js — the survey ship Kestrel: thrust, drift, rotation, fuel burn and
// damage. Newtonian enough that a route is a decision: thrust costs fuel,
// speed carries you past a site, braking costs fuel too.

import { CONFIG } from './config.js';

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    thrusting: false,
    braking: false,
    turning: 0,
    autopilot: null, // site the ship is flying itself toward, or null
    reserveUsed: false,
    docked: false,
    skimTimer: 0,
  };
}

export function angleTo(ship, tx, ty) {
  return Math.atan2(ty - ship.y, tx - ship.x);
}

export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function updateShip(ship, input, dt) {
  ship.thrusting = false;
  ship.braking = false;
  ship.turning = 0;

  // Manual input always overrides the autopilot.
  if (input.thrust || input.brake || input.turn !== 0) ship.autopilot = null;

  let thrust = 0;
  if (input.thrust && ship.fuel > 0) {
    thrust = CONFIG.shipThrust;
    ship.thrusting = true;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnThrust * dt);
  }
  if (input.brake && ship.fuel > 0) {
    ship.braking = true;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnBrake * dt);
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1) {
      const cut = Math.min(sp, 190 * dt);
      ship.vx -= (ship.vx / sp) * cut;
      ship.vy -= (ship.vy / sp) * cut;
    }
  }

  // Autopilot: turn toward the target, thrust while the nose is close,
  // brake on final approach so the ship is slow enough to scan.
  if (ship.autopilot && ship.fuel > 0) {
    const target = ship.autopilot;
    const want = angleTo(ship, target.x, target.y);
    const diff = angleDiff(ship.angle, want);
    const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
    const turn = Math.max(-1, Math.min(1, diff * 2.4));
    ship.angle += turn * CONFIG.autopilotTurn * dt;
    ship.turning = turn;
    if (dist < 420 && speedOf(ship) > 55) {
      ship.braking = true;
      const sp = speedOf(ship);
      const cut = Math.min(sp, 220 * dt);
      ship.vx -= (ship.vx / sp) * cut;
      ship.vy -= (ship.vy / sp) * cut;
    } else if (Math.abs(diff) < 0.45 && dist > CONFIG.autopilotArrive) {
      thrust = CONFIG.shipThrust;
      ship.thrusting = true;
      ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnThrust * dt);
    }
    if (dist < CONFIG.autopilotArrive) ship.autopilot = null;
  } else if (input.turn !== 0) {
    ship.angle += input.turn * CONFIG.shipTurnRate * dt;
    ship.turning = input.turn;
  }

  if (thrust > 0) {
    ship.vx += Math.cos(ship.angle) * thrust * dt;
    ship.vy += Math.sin(ship.angle) * thrust * dt;
  }

  // Drag: gentle, so drift is visible and a fast pass overshoots a site.
  const drag = Math.max(0, 1 - CONFIG.shipDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.shipMaxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.shipMaxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.shipMaxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The rim of the Reach pushes back.
  const r = Math.hypot(ship.x, ship.y);
  const maxR = CONFIG.worldRadius;
  if (r > maxR) {
    ship.x = (ship.x / r) * maxR;
    ship.y = (ship.y / r) * maxR;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
  }
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
// One-time emergency reserve: the tank hits zero, the ship gets a last
// 30 units and a warning. The second time, it is adrift for good.
export function useEmergencyReserve(ship) {
  if (ship.reserveUsed) return false;
  ship.reserveUsed = true;
  ship.fuel = CONFIG.fuelEmergencyReserve;
  return true;
}
