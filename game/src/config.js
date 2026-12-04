// config.js — every tuning number for STARWARD lives here, so balance
// changes are one edit, never a hunt through the game code.

export const CONFIG = {
  // World size in world units; the camera follows the ship.
  worldRadius: 3600,

  // Mission clock: seconds of survey window. Reaching the far sites costs time.
  missionSeconds: 600,

  // Ship physics.
  shipThrust: 150, // world units per second^2 while thrusting
  shipTurnRate: 2.7, // radians per second
  shipMaxSpeed: 330,
  shipDrag: 0.10, // per second, keeps drift visible but bounded
  shipRadius: 14,

  // Fuel: thrust is the decision. 100 units, refuel only at the station or
  // by skimming the gas giant.
  fuelMax: 100,
  fuelBurnThrust: 5.5, // per second of thrust
  fuelBurnBrake: 3.0, // per second of braking
  fuelRefuelStation: 25, // per second while docked
  fuelSkimGiant: 9, // per second while skimming Thalassa
  fuelEmergencyReserve: 30, // one-time rescue refill when the tank hits zero

  // Hull and hazards.
  hullMax: 100,
  asteroidDamage: 12,
  stormDamagePerSec: 4,
  cinderDamagePerSec: 3,

  // Scanning: hold still-ish near a site and the scan answers.
  scanRange: 190, // world units from a site's centre
  scanSeconds: 3.0, // channel time for a full scan
  scanDriftBreak: 60, // moving faster than this breaks the channel

  // Autopilot: click a world object and the ship flies itself there.
  autopilotArrive: 120, // stop thrusting inside this distance
  autopilotTurn: 2.2,

  // Sites that must be surveyed for the mission to count as complete.
  // Seven surveyable sites: five planets, the Old Beacon and the Veil
  // Anomaly. Lantern Gate is home base, not a survey target.
  surveyTargetCount: 7,

  // Scoring.
  scorePerDiscovery: 0, // discoveries pay their own science, see world.js

  // Rendering.
  canvasWidth: 1280,
  canvasHeight: 720,
  starCount: 900,
  particleCap: 420,
};
