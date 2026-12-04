// ship.js — the survey ship "Wayfarer": Newtonian drift, thrust, fuel burn, hull and the
// rescue rule. Fuel is the game's central tension: every burn spends it, and the map is
// big enough that a careless route strands you far from any depot.

import { clampValue, distanceBetween } from './random.js';

export const SHIP_START_FUEL = 100;
export const SHIP_START_HULL = 100;
export const SHIP_START_CREDITS = 40;
export const THRUST_ACCEL = 300;
export const TURN_RATE = 3.4;
export const MAX_SPEED = 430;
export const FUEL_BURN_PER_SECOND = 5.5;
export const RESCUE_COST = 25;

export function createShip(home) {
  return {
    x: home.x + 120,
    y: home.y,
    vx: 0,
    vy: 0,
    angle: 0,
    fuel: SHIP_START_FUEL,
    hull: SHIP_START_HULL,
    credits: SHIP_START_CREDITS,
    thrusting: false,
    braking: false,
    autopilot: null,
    invulnerableUntil: 0,
    flame: 0,
  };
}

export function updateShip(ship, input, dt, now) {
  ship.thrusting = false;
  ship.braking = false;

  let steer = 0;
  if (input.left) steer -= 1;
  if (input.right) steer += 1;

  if (ship.autopilot) {
    const targetAngle = Math.atan2(ship.autopilot.y - ship.y, ship.autopilot.x - ship.x);
    const diff = targetAngle - ship.angle;
    let wrapped = diff;
    while (wrapped > Math.PI) wrapped -= Math.PI * 2;
    while (wrapped < -Math.PI) wrapped += Math.PI * 2;
    steer = clampValue(wrapped * 2.2, -1, 1);
    const dist = distanceBetween(ship.x, ship.y, ship.autopilot.x, ship.autopilot.y);
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (dist < 70) {
      ship.autopilot = null;
    } else if (Math.abs(wrapped) < 0.5 && speed < MAX_SPEED * 0.85) {
      applyThrust(ship, dt);
    } else if (speed > 60) {
      applyBrake(ship, dt);
    }
  } else {
    if (input.up) applyThrust(ship, dt);
    if (input.down) applyBrake(ship, dt);
  }

  ship.angle += steer * TURN_RATE * dt;

  // Gentle drag keeps drift readable without killing the Newtonian feel.
  const drag = Math.exp(-0.14 * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.flame = ship.thrusting ? Math.min(1, ship.flame + dt * 6) : Math.max(0, ship.flame - dt * 5);
}

function applyThrust(ship, dt) {
  if (ship.fuel <= 0) return;
  ship.thrusting = true;
  ship.fuel = Math.max(0, ship.fuel - FUEL_BURN_PER_SECOND * dt);
  ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
  ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
}

function applyBrake(ship, dt) {
  ship.braking = true;
  const factor = Math.exp(-1.6 * dt);
  ship.vx *= factor;
  ship.vy *= factor;
}

export function shipSpeed(ship) {
  return Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
}

export function damageShip(ship, amount, now) {
  if (now < ship.invulnerableUntil) return false;
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invulnerableUntil = now + 0.9;
  return true;
}

export function canRescue(ship) {
  return ship.fuel <= 0.5 && ship.credits >= RESCUE_COST;
}

export function applyRescue(ship, home) {
  ship.credits -= RESCUE_COST;
  ship.fuel = 45;
  ship.x = home.x + 120;
  ship.y = home.y;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = 0;
  ship.autopilot = null;
}
