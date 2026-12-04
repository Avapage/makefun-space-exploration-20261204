// scan.js — survey work: scanning and landing on planets and anomalies, plus the
// discovery log. A scan answers in seconds; a landing pays the yield and writes the
// story of the world into the log, which is what the pilot remembers the Reach by.

import { distanceBetween } from './random.js';
import { shipSpeed } from './ship.js';

export const SCAN_RANGE = 170;
export const SCAN_MAX_SPEED = 70;
export const SCAN_DURATION = 2.6;
export const LAND_RANGE = 110;
export const LAND_MAX_SPEED = 45;
export const LAND_DURATION = 1.6;
export const SCAN_REWARD = 10;

export function createScanState() {
  return {
    active: null,
    progress: 0,
    kind: null,
    landing: null,
    landProgress: 0,
  };
}

export function nearestScannable(ship, sector) {
  let best = null;
  let bestDist = Infinity;
  for (const p of sector.planets) {
    if (p.scanned) continue;
    const d = distanceBetween(ship.x, ship.y, p.x, p.y) - p.radius;
    if (d < bestDist) { bestDist = d; best = { body: p, kind: 'planet' }; }
  }
  for (const a of sector.anomalies) {
    if (a.scanned) continue;
    const d = distanceBetween(ship.x, ship.y, a.x, a.y) - a.radius;
    if (d < bestDist) { bestDist = d; best = { body: a, kind: 'anomaly' }; }
  }
  return best && bestDist < SCAN_RANGE ? best : null;
}

export function nearestLandable(ship, sector) {
  for (const p of sector.planets) {
    if (!p.scanned || p.landed) continue;
    const d = distanceBetween(ship.x, ship.y, p.x, p.y) - p.radius;
    if (d < LAND_RANGE) return p;
  }
  return null;
}

export function updateScan(scan, ship, sector, dt, hooks) {
  if (scan.active) {
    const target = scan.active;
    const d = distanceBetween(ship.x, ship.y, target.body.x, target.body.y) - target.body.radius;
    const tooFast = shipSpeed(ship) > SCAN_MAX_SPEED + 25;
    if (d > SCAN_RANGE + 40 || tooFast) {
      scan.active = null;
      scan.progress = 0;
      hooks.onScanInterrupted();
      return;
    }
    scan.progress += dt / SCAN_DURATION;
    if (Math.floor(scan.progress * 10) !== Math.floor((scan.progress - dt / SCAN_DURATION) * 10)) hooks.onScanTick();
    if (scan.progress >= 1) {
      completeScan(scan, ship, hooks);
    }
    return;
  }
  if (scan.landing) {
    const planet = scan.landing;
    const d = distanceBetween(ship.x, ship.y, planet.x, planet.y) - planet.radius;
    if (d > LAND_RANGE + 50 || shipSpeed(ship) > LAND_MAX_SPEED + 30) {
      scan.landing = null;
      scan.landProgress = 0;
      hooks.onLandInterrupted();
      return;
    }
    scan.landProgress += dt / LAND_DURATION;
    if (scan.landProgress >= 1) {
      completeLanding(scan, ship, hooks);
    }
  }
}

export function tryStartScan(scan, ship, sector, hooks) {
  if (scan.active || scan.landing) return false;
  const target = nearestScannable(ship, sector);
  if (!target) { hooks.onNoTarget('scan'); return false; }
  if (shipSpeed(ship) > SCAN_MAX_SPEED) { hooks.onTooFast('scan'); return false; }
  scan.active = target;
  scan.progress = 0;
  hooks.onScanStarted(target);
  return true;
}

export function tryStartLanding(scan, ship, sector, hooks) {
  if (scan.active || scan.landing) return false;
  const planet = nearestLandable(ship, sector);
  if (!planet) { hooks.onNoTarget('land'); return false; }
  if (shipSpeed(ship) > LAND_MAX_SPEED) { hooks.onTooFast('land'); return false; }
  scan.landing = planet;
  scan.landProgress = 0;
  hooks.onLandStarted(planet);
  return true;
}

function completeScan(scan, ship, hooks) {
  const target = scan.active;
  scan.active = null;
  scan.progress = 0;
  target.body.scanned = true;
  ship.credits += SCAN_REWARD;
  hooks.onScanComplete(target);
}

function completeLanding(scan, ship, hooks) {
  const planet = scan.landing;
  scan.landing = null;
  scan.landProgress = 0;
  planet.landed = true;
  ship.credits += planet.yieldCredits;
  ship.fuel = Math.min(100, ship.fuel + 18);
  hooks.onLandComplete(planet);
}

export function createLog() {
  return [];
}

export function addLogEntry(log, clock, kind, text) {
  log.unshift({ time: clock, kind, text });
  if (log.length > 40) log.length = 40;
  return log[0];
}
