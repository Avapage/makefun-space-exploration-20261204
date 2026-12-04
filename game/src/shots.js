// shots.js — screenshot staging for Starlight Charter. A ?demo= parameter on the page
// URL drops the game into a real mid-flight state (real code, real rendering) so the
// screenshots show the game at its richest: title, flight, scanning and a full log.
// With no parameter the game starts normally from the title screen.

import { addLogEntry } from './scan.js';
import { chartedSurvey, totalSurveyValue } from './sector.js';

function markScanned(game, planetIndex, landed) {
  const p = game.sector.planets[planetIndex];
  if (!p) return;
  p.scanned = true;
  if (landed) p.landed = true;
}

function seedLog(game) {
  const entries = [
    ['scan', 'Scanned Kestrel Prime (Garden world): Bioluminescent meadows stretch to the horizon. Pollen drifts like snow. (+10 cr survey data)'],
    ['land', 'Landed on Kestrel Prime: harvested 96 credits of garden resources. Tanks topped up +18 fuel.'],
    ['scan', 'Scanned Veil-3 (Ocean world): A single ocean, no land at all. Storms the size of continents roll below. (+10 cr survey data)'],
    ['find', 'Salvage pod recovered: +28 credits of spare parts and data cores.'],
    ['scan', 'Logged anomaly Derelict Ark "Vesper": A generation ship, dark for a century. Its log core is intact and priceless. (+10 cr survey data)'],
    ['land', 'Landed on Ember Hollow: harvested 112 credits of volcanic resources. Tanks topped up +18 fuel.'],
    ['warn', 'Hull strike in an asteroid field! Hull down to 76.'],
    ['scan', 'Scanned Tideglass (Ice world): Under the ice, a dark sea moves. The sonar says it is warm. (+10 cr survey data)'],
  ];
  entries.forEach(([kind, text], i) => addLogEntry(game.log, 240 + i * 95, kind, text));
}

export function applyDemoState(game, el) {
  const params = new URLSearchParams(window.location.search);
  const demo = params.get('demo');
  if (!demo) return;
  const ship = game.ship;

  if (demo === 'flight') {
    markScanned(game, 0, true);
    markScanned(game, 1, false);
    markScanned(game, 2, false);
    game.sector.anomalies[0].scanned = true;
    game.discoveries = 4;
    ship.credits = 148;
    ship.fuel = 62;
    ship.hull = 88;
    const target = game.sector.planets[3];
    ship.x = target.x - 560;
    ship.y = target.y - 260;
    ship.vx = 150;
    ship.vy = 55;
    ship.angle = 0.35;
    ship.autopilot = { x: target.x, y: target.y };
    game.camera.x = ship.x - 640;
    game.camera.y = ship.y - 360;
    seedLog(game);
    startDemoPlay(game, el);
  } else if (demo === 'scan') {
    markScanned(game, 0, true);
    markScanned(game, 1, false);
    game.discoveries = 2;
    ship.credits = 96;
    ship.fuel = 71;
    const target = game.sector.planets[4];
    ship.x = target.x - (target.radius + 90);
    ship.y = target.y + 30;
    ship.vx = 12;
    ship.vy = -6;
    ship.angle = 0.1;
    game.scan.active = { body: target, kind: 'planet' };
    game.scan.progress = 0.3;
    game.camera.x = ship.x - 640;
    game.camera.y = ship.y - 360;
    seedLog(game);
    startDemoPlay(game, el);
  } else if (demo === 'log') {
    for (let i = 0; i < 9; i++) markScanned(game, i, i % 3 === 0);
    game.sector.anomalies[0].scanned = true;
    game.sector.anomalies[1].scanned = true;
    game.discoveries = 11;
    ship.credits = 342;
    ship.fuel = 84;
    ship.hull = 76;
    ship.x = game.sector.home.x + 260;
    ship.y = game.sector.home.y + 80;
    ship.vx = 20;
    ship.vy = 10;
    ship.angle = -0.4;
    game.camera.x = ship.x - 640;
    game.camera.y = ship.y - 360;
    seedLog(game);
    const pct = Math.floor((chartedSurvey(game.sector) / totalSurveyValue(game.sector)) * 100);
    addLogEntry(game.log, 1420, 'find', 'Survey ' + pct + '% complete. Three worlds and one anomaly remain in the Reach.');
    startDemoPlay(game, el);
  }
}

function startDemoPlay(game, el) {
  game.state = 'playing';
  game.clock = 620;
  el.titleScreen.classList.add('hidden');
  el.hud.classList.remove('hidden');
}
