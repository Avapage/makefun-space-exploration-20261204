// main.js — Starlight Charter: boot, the game loop and the state machine.
// States: title → playing ⇄ paused → victory / wrecked / stranded. The loop owns
// time, collisions, refuelling, the win check and the wiring between ship, scan,
// render and HUD. Nothing here reaches the network; the game is static files only.

import { buildSector, totalSurveyValue, chartedSurvey, SECTOR_WIDTH, SECTOR_HEIGHT } from './sector.js';
import { createShip, updateShip, shipSpeed, damageShip, canRescue, applyRescue } from './ship.js';
import { createScanState, updateScan, tryStartScan, tryStartLanding, nearestScannable, nearestLandable, createLog, addLogEntry } from './scan.js';
import { createCamera, updateCamera, drawWorld, drawMinimap } from './render.js';
import { bindHud, updateMeters, renderLog, showToast, showTargetCard, hideTargetCard, showScanMeter, hideScanMeter, showEndScreen } from './hud.js';
import { createInput, bindInput, consumeEdges } from './input.js';
import { createAudio, ensureAudio, setThrustSound, playScanTick, playScanDone, playDiscovery, playLand, playDamage, playClick, playRefuel, playVictory } from './audio.js';
import { clampValue, distanceBetween, formatClock } from './random.js';
import { applyDemoState } from './shots.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const REFUEL_RATE = 26;
const REPAIR_RATE = 20;
const DEPOT_FUEL_PRICE = 15;
const DEPOT_FUEL_AMOUNT = 25;
const STATION_REPAIR_PRICE = 10;

const canvas = document.getElementById('game');
const minimapCanvas = document.getElementById('minimap');
const ctx = canvas.getContext('2d');
const mapCtx = minimapCanvas.getContext('2d');
const el = bindHud();
const input = createInput();
const audio = createAudio();

const game = {
  state: 'title',
  sector: buildSector(),
  ship: null,
  scan: createScanState(),
  camera: createCamera(),
  log: createLog(),
  clock: 0,
  time: 0,
  selected: null,
  totalSurvey: 0,
  discoveries: 0,
  fuelBurned: 0,
  lastFuel: 100,
  dockedAtHome: false,
  lastTickSecond: -1,
};

function resetGame() {
  game.sector = buildSector();
  game.ship = createShip(game.sector.home);
  game.scan = createScanState();
  game.camera = createCamera();
  game.log = createLog();
  game.clock = 0;
  game.time = 0;
  game.selected = null;
  game.totalSurvey = totalSurveyValue(game.sector);
  game.discoveries = 0;
  game.fuelBurned = 0;
  game.lastFuel = 100;
  game.dockedAtHome = false;
  game.lastTickSecond = -1;
  game.camera.x = clampValue(game.ship.x - VIEW_W / 2, -140, SECTOR_WIDTH - VIEW_W + 140);
  game.camera.y = clampValue(game.ship.y - VIEW_H / 2, -140, SECTOR_HEIGHT - VIEW_H + 140);
  addLogEntry(game.log, 0, 'info', 'Expedition launched from Meridian Gate. The Kestrel Reach awaits its first chart.');
  addLogEntry(game.log, 0, 'info', 'Contract: scan and land on all 12 worlds and log all 3 anomalies, then dock home.');
  renderLog(el, game.log);
}

function surveyPercent() {
  return (chartedSurvey(game.sector) / game.totalSurvey) * 100;
}

function startPlaying() {
  ensureAudio(audio);
  playClick(audio);
  game.state = 'playing';
  el.titleScreen.classList.add('hidden');
  el.endScreen.classList.add('hidden');
  el.hud.classList.remove('hidden');
  el.pauseScreen.classList.add('hidden');
}

function showTitle() {
  game.state = 'title';
  el.titleScreen.classList.remove('hidden');
  el.hud.classList.add('hidden');
  el.endScreen.classList.add('hidden');
}

function endGame(won, title, text) {
  game.state = won ? 'victory' : 'gameover';
  setThrustSound(audio, false);
  if (won) playVictory(audio);
  const stats = [
    { value: Math.floor(surveyPercent()) + '%', label: 'SURVEYED' },
    { value: String(game.discoveries), label: 'DISCOVERIES' },
    { value: String(game.ship.credits), label: 'CREDITS' },
    { value: formatClock(game.clock), label: 'MISSION TIME' },
  ];
  showEndScreen(el, title, text, stats);
  el.hud.classList.add('hidden');
}

function nearestBodyAt(wx, wy) {
  let best = null;
  let bestDist = Infinity;
  const consider = (body, pad) => {
    const d = distanceBetween(wx, wy, body.x, body.y) - body.radius;
    if (d < pad && d < bestDist) { bestDist = d; best = body; }
  };
  for (const p of game.sector.planets) consider(p, 26);
  for (const a of game.sector.anomalies) consider(a, 26);
  consider(game.sector.home, 30);
  for (const d of game.sector.depots) consider(d, 26);
  return best;
}

function describeSelected(body) {
  if (body.kind) {
    if (body.scanned && body.landed) {
      return { info: body.label + ' · charted and harvested. ' + body.discovery, hint: 'Fully charted. Fly on to the next world.' };
    }
    if (body.scanned) {
      return { info: body.label + ' · ' + body.discovery + ' Yield on landing: ' + body.yieldCredits + ' credits.', hint: 'Slow below 45 and press F within range to land.' };
    }
    return { info: 'Uncharted world. Range and composition unknown until scanned.', hint: 'Close to within range, slow below 70 and press E to scan.' };
  }
  if (body.label) {
    if (body.scanned) return { info: body.label + ' · ' + body.blurb, hint: 'Logged. Worth ' + body.yieldCredits + ' credits of survey data.' };
    return { info: 'Unknown signal. Something out here is worth a closer look.', hint: 'Close in, slow down and press E to scan it.' };
  }
  if (body === game.sector.home) {
    return { info: 'Meridian Gate — home station. Free refuel and hull repair while docked.', hint: 'Dock here with a full survey to complete the contract.' };
  }
  return { info: 'Fuel depot. 25 fuel for 15 credits. Press E while docked to buy.', hint: 'Fuel is life out here. Top up before the long legs.' };
}

function handleClick(wx, wy) {
  const body = nearestBodyAt(wx, wy);
  if (body) {
    game.selected = body;
    showTargetCard(el, body, describeSelected(body));
    return;
  }
  game.selected = null;
  hideTargetCard(el);
  game.ship.autopilot = { x: clampValue(wx, 30, SECTOR_WIDTH - 30), y: clampValue(wy, 30, SECTOR_HEIGHT - 30) };
  showToast(el, 'Course set. Autopilot engaged — any manual thrust cancels it.', 2200);
}

function checkCollisions(now) {
  const ship = game.ship;
  for (const field of game.sector.fields) {
    for (const rock of field.rocks) {
      const d = distanceBetween(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + 14) {
        if (damageShip(ship, 12, now)) {
          game.camera.shake = 14;
          playDamage(audio);
          ship.vx = -ship.vx * 0.4;
          ship.vy = -ship.vy * 0.4;
          addLogEntry(game.log, game.clock, 'warn', 'Hull strike in an asteroid field! Hull down to ' + Math.floor(ship.hull) + '.');
          renderLog(el, game.log);
          showToast(el, 'HULL STRIKE — asteroid impact! Hull ' + Math.floor(ship.hull), 2600);
        }
      }
    }
  }
  for (const p of game.sector.planets) {
    const d = distanceBetween(ship.x, ship.y, p.x, p.y);
    if (d < p.radius + 14) {
      const nx = (ship.x - p.x) / (d || 1);
      const ny = (ship.y - p.y) / (d || 1);
      ship.x = p.x + nx * (p.radius + 14);
      ship.y = p.y + ny * (p.radius + 14);
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 2 * into * nx;
        ship.vy -= 2 * into * ny;
        if (-into > 120 && damageShip(ship, 6, now)) {
          game.camera.shake = 10;
          playDamage(audio);
          addLogEntry(game.log, game.clock, 'warn', 'Hard contact with ' + p.name + '. Hull ' + Math.floor(ship.hull) + '.');
          renderLog(el, game.log);
        }
      }
    }
  }
}

function checkPickups() {
  const ship = game.ship;
  for (const pod of game.sector.pods) {
    if (pod.taken) continue;
    if (distanceBetween(ship.x, ship.y, pod.x, pod.y) < pod.radius + 18) {
      pod.taken = true;
      ship.credits += pod.value;
      game.discoveries += 1;
      playDiscovery(audio);
      addLogEntry(game.log, game.clock, 'find', 'Salvage pod recovered: +' + pod.value + ' credits of spare parts and data cores.');
      renderLog(el, game.log);
      showToast(el, 'SALVAGE RECOVERED · +' + pod.value + ' CREDITS', 2600);
    }
  }
}

function checkStations(dt) {
  const ship = game.ship;
  const home = game.sector.home;
  const nearHome = distanceBetween(ship.x, ship.y, home.x, home.y) < home.radius + 46;
  if (nearHome && shipSpeed(ship) < 60) {
    game.dockedAtHome = true;
    if (ship.fuel < 100) ship.fuel = Math.min(100, ship.fuel + REFUEL_RATE * dt);
    if (ship.hull < 100) ship.hull = Math.min(100, ship.hull + REPAIR_RATE * dt);
    if (surveyPercent() >= 100 && game.state === 'playing') {
      endGame(true, 'SECTOR CHARTED', 'Every world scanned, every anomaly logged, and the Wayfarer home safe. The Kestrel Reach is yours on the charts now, Captain.');
      return;
    }
  } else {
    game.dockedAtHome = false;
  }
  for (const depot of game.sector.depots) {
    const near = distanceBetween(ship.x, ship.y, depot.x, depot.y) < depot.radius + 40;
    if (near && shipSpeed(ship) < 60) {
      if (ship.fuel < 76 && ship.credits >= DEPOT_FUEL_PRICE && game.time - (depot.lastBuy || 0) > 1.2) {
        depot.lastBuy = game.time;
        ship.credits -= DEPOT_FUEL_PRICE;
        ship.fuel = Math.min(100, ship.fuel + DEPOT_FUEL_AMOUNT);
        playRefuel(audio);
        addLogEntry(game.log, game.clock, 'info', 'Bought 25 fuel at ' + depot.name + ' for 15 credits.');
        renderLog(el, game.log);
        showToast(el, depot.name.toUpperCase() + ' · +25 FUEL (−15 CR)', 2400);
      }
    }
  }
}

function scanHooks() {
  return {
    onScanStarted: (target) => {
      playClick(audio);
      showToast(el, 'SCANNING ' + target.body.name.toUpperCase() + ' — HOLD STEADY', 2200);
    },
    onScanTick: () => playScanTick(audio),
    onScanInterrupted: () => { showToast(el, 'SCAN INTERRUPTED — hold position and stay slow', 2400); },
    onScanComplete: (target) => {
      playScanDone(audio);
      game.discoveries += 1;
      if (target.kind === 'planet') {
        addLogEntry(game.log, game.clock, 'scan', 'Scanned ' + target.body.name + ' (' + target.body.label + '): ' + target.body.discovery + ' (+10 cr survey data)');
        showToast(el, 'DISCOVERY · ' + target.body.name.toUpperCase() + ' — ' + target.body.label.toUpperCase(), 3800);
      } else {
        addLogEntry(game.log, game.clock, 'scan', 'Logged anomaly ' + target.body.name + ': ' + target.body.blurb + ' (+10 cr survey data)');
        showToast(el, 'ANOMALY LOGGED · ' + target.body.name.toUpperCase(), 3800);
      }
      renderLog(el, game.log);
      if (game.selected === target.body) showTargetCard(el, target.body, describeSelected(target.body));
    },
    onLandStarted: (planet) => {
      playClick(audio);
      showToast(el, 'LANDING ON ' + planet.name.toUpperCase() + ' — HOLD STEADY', 2200);
    },
    onLandInterrupted: () => { showToast(el, 'LANDING ABORTED — approach slow and steady', 2400); },
    onLandComplete: (planet) => {
      playLand(audio);
      playDiscovery(audio);
      game.discoveries += 1;
      addLogEntry(game.log, game.clock, 'land', 'Landed on ' + planet.name + ': harvested ' + planet.yieldCredits + ' credits of ' + planet.label.toLowerCase() + ' resources. Tanks topped up +18 fuel.');
      showToast(el, 'HARVESTED ' + planet.name.toUpperCase() + ' · +' + planet.yieldCredits + ' CREDITS', 3800);
      renderLog(el, game.log);
      if (game.selected === planet) showTargetCard(el, planet, describeSelected(planet));
      if (surveyPercent() >= 100) {
        showToast(el, 'SURVEY COMPLETE — RETURN TO MERIDIAN GATE AND DOCK', 5000);
        addLogEntry(game.log, game.clock, 'find', 'Survey complete! Every world and anomaly charted. Dock at Meridian Gate to finish the contract.');
        renderLog(el, game.log);
      }
    },
    onNoTarget: (what) => {
      showToast(el, what === 'scan' ? 'NOTHING TO SCAN HERE — fly close to an uncharted world or anomaly' : 'NOTHING TO LAND ON — scan a world first, then approach it slowly', 2600);
    },
    onTooFast: (what) => {
      showToast(el, what === 'scan' ? 'TOO FAST TO SCAN — brake below 70 speed (S key)' : 'TOO FAST TO LAND — brake below 45 speed (S key)', 2600);
    },
  };
}

function updatePlaying(dt, edges) {
  const ship = game.ship;
  const now = game.time;
  if (edges.pause) {
    game.state = 'paused';
    el.pauseScreen.classList.remove('hidden');
    setThrustSound(audio, false);
    return;
  }
  if (edges.mute) {
    audio.muted = !audio.muted;
    showToast(el, audio.muted ? 'SOUND OFF' : 'SOUND ON', 1400);
  }
  if (edges.click) handleClick(input.clickWorldX, input.clickWorldY);
  if (edges.scan) tryStartScan(game.scan, ship, game.sector, scanHooks());
  if (edges.land) tryStartLanding(game.scan, ship, game.sector, scanHooks());
  if (edges.rescue) {
    if (canRescue(ship)) {
      applyRescue(ship, game.sector.home);
      addLogEntry(game.log, game.clock, 'warn', 'Emergency rescue tug called (−25 cr). Towed back to Meridian Gate with 45 fuel.');
      renderLog(el, game.log);
      showToast(el, 'RESCUE TUG · −25 CR · BACK AT MERIDIAN GATE', 3400);
    } else if (ship.fuel <= 0.5) {
      showToast(el, 'RESCUE NEEDS 25 CREDITS — you hold ' + ship.credits, 2600);
    }
  }

  const fuelBefore = ship.fuel;
  updateShip(ship, input, dt, now);
  game.fuelBurned += Math.max(0, fuelBefore - ship.fuel);
  setThrustSound(audio, ship.thrusting && ship.fuel > 0);

  // Keep the ship inside the sector.
  ship.x = clampValue(ship.x, 30, SECTOR_WIDTH - 30);
  ship.y = clampValue(ship.y, 30, SECTOR_HEIGHT - 30);

  updateScan(game.scan, ship, game.sector, dt, scanHooks());
  checkCollisions(now);
  checkPickups();
  checkStations(dt);

  if (ship.fuel <= 0 && shipSpeed(ship) < 8 && !game.dockedAtHome) {
    if (ship.credits >= 25) {
      showToast(el, 'OUT OF FUEL — press R for a rescue tug (−25 cr)', 3000);
    } else {
      endGame(false, 'SIGNAL LOST', 'The Wayfarer drifted out of fuel with no credits for a rescue tug, far from any station. The Reach keeps its silence.');
      return;
    }
  }
  if (ship.hull <= 0) {
    endGame(false, 'HULL BREACH', 'The Wayfarer broke apart in the dark. The expedition ends here — but the charts you made survive.');
    return;
  }

  // Low-fuel warning once per crossing.
  if (ship.fuel < 25 && game.lastFuel >= 25) {
    addLogEntry(game.log, game.clock, 'warn', 'Fuel below 25. Nearest refuel: Meridian Gate or a depot. Plan the route home.');
    renderLog(el, game.log);
    showToast(el, 'LOW FUEL — find a station or depot', 3200);
  }
  game.lastFuel = ship.fuel;

  // Objective line follows progress.
  const pct = Math.floor(surveyPercent());
  el.objectiveText.textContent = pct >= 100
    ? 'Survey complete — dock at Meridian Gate to finish the contract.'
    : 'Chart the Kestrel Reach: ' + pct + '% surveyed. Scan worlds (E), land to harvest (F), watch your fuel.';
}

function updateTitle(dt, edges) {
  // Slow cinematic pan across the busiest part of the sector behind the title:
  // Kestrel Prime, Veil-3, Tideglass and Lantern Fall all stay in frame.
  game.time += dt;
  game.camera.x = clampValue(2100 + Math.sin(game.time * 0.05) * 320 - VIEW_W / 2, -140, SECTOR_WIDTH - VIEW_W + 140);
  game.camera.y = clampValue(1300 + Math.cos(game.time * 0.04) * 170 - VIEW_H / 2, -140, SECTOR_HEIGHT - VIEW_H + 140);
  if (edges.confirm) startPlaying();
}

function draw() {
  drawWorld(ctx, game.sector, game.ship, game.camera, game.scan, game.selected, game.time, VIEW_W, VIEW_H);
  drawMinimap(mapCtx, game.sector, game.ship, game.selected);
}

let lastTimestamp = 0;
function frame(timestamp) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0.016);
  lastTimestamp = timestamp;
  game.time += dt;
  const edges = consumeEdges(input);

  if (game.state === 'title') {
    updateTitle(dt, edges);
  } else if (game.state === 'playing') {
    game.clock += dt;
    updatePlaying(dt, edges);
    updateCamera(game.camera, game.ship, dt, VIEW_W, VIEW_H);
    updateMeters(el, game.ship, surveyPercent(), game.clock);
    if (game.scan.active) showScanMeter(el, 'SCANNING ' + game.scan.active.body.name.toUpperCase(), game.scan.progress);
    else if (game.scan.landing) showScanMeter(el, 'LANDING ON ' + game.scan.landing.name.toUpperCase(), game.scan.landProgress);
    else hideScanMeter(el);
  } else if (game.state === 'paused') {
    if (edges.pause || edges.confirm) {
      game.state = 'playing';
      el.pauseScreen.classList.add('hidden');
    }
  } else {
    // victory / gameover: keep the world visible behind the end screen.
    if (edges.confirm) {
      resetGame();
      startPlaying();
    }
  }
  draw();
}

function worldFromScreen(sx, sy, rectW, rectH) {
  const scaleX = VIEW_W / rectW;
  const scaleY = VIEW_H / rectH;
  return {
    x: game.camera.x + sx * scaleX,
    y: game.camera.y + sy * scaleY,
  };
}

resetGame();
bindInput(input, canvas, worldFromScreen);
document.getElementById('launchButton').addEventListener('click', () => startPlaying());
document.getElementById('resumeButton').addEventListener('click', () => {
  game.state = 'playing';
  el.pauseScreen.classList.add('hidden');
});
document.getElementById('restartButtonPause').addEventListener('click', () => {
  resetGame();
  startPlaying();
});
document.getElementById('againButton').addEventListener('click', () => {
  resetGame();
  startPlaying();
});
applyDemoState(game, el);
renderLog(el, game.log);
updateMeters(el, game.ship, surveyPercent(), game.clock);
requestAnimationFrame(frame);
