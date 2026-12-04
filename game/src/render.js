// render.js — draws the whole Kestrel Reach on canvas: parallax starfield and nebulae,
// planets with rings and moons, the home station and depots, asteroid fields, salvage
// pods, the ship with its engine flame, scan rings, and the minimap. All art is
// procedural; nothing is loaded from a file.

import { SECTOR_WIDTH, SECTOR_HEIGHT } from './sector.js';
import { clampValue, distanceBetween } from './random.js';
import { shipSpeed } from './ship.js';

export function createCamera() {
  return { x: 0, y: 0, shake: 0 };
}

export function updateCamera(camera, ship, dt, viewW, viewH) {
  const tx = clampValue(ship.x - viewW / 2, -140, SECTOR_WIDTH - viewW + 140);
  const ty = clampValue(ship.y - viewH / 2, -140, SECTOR_HEIGHT - viewH + 140);
  const k = 1 - Math.exp(-5 * dt);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
  camera.shake = Math.max(0, camera.shake - dt * 26);
}

export function drawWorld(ctx, sector, ship, camera, scan, selected, time, viewW, viewH) {
  ctx.save();
  ctx.clearRect(0, 0, viewW, viewH);
  const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  ctx.translate(-camera.x + shakeX, -camera.y + shakeY);

  drawNebulae(ctx, sector, camera);
  drawStars(ctx, sector, camera, viewW, viewH);
  drawSectorBorder(ctx);
  drawDepots(ctx, sector, time);
  drawHomeStation(ctx, sector, time);
  drawPlanets(ctx, sector, time);
  drawAnomalies(ctx, sector, time);
  drawPods(ctx, sector, time);
  drawAsteroidFields(ctx, sector, time);
  drawScanEffects(ctx, scan, time);
  drawShip(ctx, ship, time);
  drawAutopilotLine(ctx, ship);
  if (selected) drawSelectionRing(ctx, selected, time);
  ctx.restore();
}

function drawNebulae(ctx, sector, camera) {
  for (const n of sector.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.radius);
    g.addColorStop(0, 'hsla(' + n.hue + ', 70%, 55%, ' + n.alpha + ')');
    g.addColorStop(1, 'hsla(' + n.hue + ', 70%, 55%, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, sector, camera, viewW, viewH) {
  for (const star of sector.stars) {
    const px = star.layer === 0 ? star.x - camera.x * 0.25 : star.x - camera.x * 0.5;
    const py = star.layer === 0 ? star.y - camera.y * 0.25 : star.y - camera.y * 0.5;
    const wrapX = ((px % SECTOR_WIDTH) + SECTOR_WIDTH) % SECTOR_WIDTH;
    const wrapY = ((py % SECTOR_HEIGHT) + SECTOR_HEIGHT) % SECTOR_HEIGHT;
    if (wrapX < camera.x - 20 || wrapX > camera.x + viewW + 20) continue;
    if (wrapY < camera.y - 20 || wrapY > camera.y + viewH + 20) continue;
    ctx.globalAlpha = star.twinkle * (0.55 + 0.45 * Math.sin(Date.now() / 700 + star.x));
    ctx.fillStyle = '#dfe9ff';
    ctx.fillRect(wrapX, wrapY, star.size, star.size);
    if (star.bright) {
      ctx.globalAlpha = star.twinkle * 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wrapX - star.size * 2, wrapY - 0.5, star.size * 5, 1);
      ctx.fillRect(wrapX - 0.5, wrapY - star.size * 2, 1, star.size * 5);
    }
  }
  ctx.globalAlpha = 1;
}

function drawSectorBorder(ctx) {
  ctx.strokeStyle = 'rgba(111, 227, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(20, 20, SECTOR_WIDTH - 40, SECTOR_HEIGHT - 40);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(143, 168, 200, 0.8)';
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  ctx.fillText('KESTREL REACH — SURVEY SECTOR 7', 34, 14);
}

function drawHomeStation(ctx, sector, time) {
  const h = sector.home;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#6fe3ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-time * 0.25);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#8fa8c8';
    ctx.fillRect(-4, -h.radius - 14, 8, 18);
  }
  ctx.restore();
  ctx.fillStyle = '#0a1424';
  ctx.beginPath();
  ctx.arc(h.x, h.y, h.radius - 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6fe3ff';
  ctx.beginPath();
  ctx.arc(h.x, h.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#cfe6ff';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN GATE', h.x, h.y + h.radius + 20);
  ctx.fillStyle = 'rgba(111, 227, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(h.x, h.y, h.radius + 10 + Math.sin(time * 2) * 3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(111, 227, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
}

function drawDepots(ctx, sector, time) {
  for (const d of sector.depots) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-d.radius / 2, -d.radius / 2, d.radius, d.radius);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(d.name.toUpperCase(), d.x, d.y + d.radius + 18);
    ctx.fillText('FUEL · 15 CR / 25 FUEL', d.x, d.y + d.radius + 34);
    ctx.textAlign = 'left';
  }
}

function drawPlanets(ctx, sector, time) {
  for (const p of sector.planets) {
    drawPlanet(ctx, p, time);
  }
}

function drawPlanet(ctx, p, time) {
  if (p.hasRings) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.95, p.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.35, p.radius * 0.1, p.x, p.y, p.radius);
  g.addColorStop(0, p.colors[1]);
  g.addColorStop(0.65, p.colors[0]);
  g.addColorStop(1, p.colors[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands and craters give each world a face.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = p.colors[2];
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + (i - 1) * p.radius * 0.55, p.radius * 1.05, p.radius * 0.16, 0.15 * i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#000000';
  const craterSeed = p.radius * 7 + p.x;
  for (let i = 0; i < 4; i++) {
    const cx = p.x + Math.sin(craterSeed + i * 2.4) * p.radius * 0.55;
    const cy = p.y + Math.cos(craterSeed + i * 1.7) * p.radius * 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, p.radius * 0.1 + i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (p.moons > 0) {
    const mx = p.x + Math.cos(time * p.orbitSpeed + p.orbitAngle) * (p.radius + 26);
    const my = p.y + Math.sin(time * p.orbitSpeed + p.orbitAngle) * (p.radius + 26);
    ctx.fillStyle = '#c8d2e0';
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Charted state: a ring and a tick so the map reads at a glance.
  if (p.scanned) {
    ctx.strokeStyle = p.landed ? 'rgba(255, 215, 106, 0.9)' : 'rgba(111, 227, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = p.scanned ? '#eaf2ff' : '#9fb4d0';
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.radius + 20);
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = p.scanned ? '#ffd76a' : 'rgba(143, 168, 200, 0.75)';
  ctx.fillText(p.scanned ? (p.landed ? 'CHARTED · HARVESTED' : 'SCANNED · ' + p.label.toUpperCase()) : 'UNCHARTED', p.x, p.y + p.radius + 36);
  ctx.textAlign = 'left';
}

function drawAnomalies(ctx, sector, time) {
  for (const a of sector.anomalies) {
    const pulse = 1 + Math.sin(time * 3) * 0.12;
    ctx.strokeStyle = a.scanned ? 'rgba(185, 255, 158, 0.8)' : 'rgba(201, 184, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.radius * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = a.scanned ? '#b9ff9e' : '#c9b8ff';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const ang = time * 0.8 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(a.x + Math.cos(ang) * (a.radius + 4), a.y + Math.sin(ang) * (a.radius + 4));
      ctx.lineTo(a.x + Math.cos(ang) * (a.radius + 12), a.y + Math.sin(ang) * (a.radius + 12));
      ctx.stroke();
    }
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = a.scanned ? '#b9ff9e' : '#c9b8ff';
    ctx.textAlign = 'center';
    ctx.fillText(a.scanned ? a.name.toUpperCase() + ' · LOGGED' : '??? ANOMALY', a.x, a.y + a.radius + 18);
    ctx.textAlign = 'left';
  }
}

function drawPods(ctx, sector, time) {
  for (const pod of sector.pods) {
    if (pod.taken) continue;
    const bob = Math.sin(time * 2 + pod.x) * 3;
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(pod.x - 7, pod.y - 5 + bob, 14, 10);
    ctx.strokeStyle = '#8a6428';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pod.x - 7, pod.y - 5 + bob, 14, 10);
    ctx.fillStyle = '#06121f';
    ctx.font = 'bold 9px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('$', pod.x, pod.y + 3 + bob);
    ctx.textAlign = 'left';
  }
}

function drawAsteroidFields(ctx, sector, time) {
  for (const field of sector.fields) {
    for (const rock of field.rocks) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.angle + time * rock.spin * 0.2);
      ctx.fillStyle = 'rgba(139, 139, 139, ' + (0.55 + rock.shade * 0.3) + ')';
      ctx.beginPath();
      ctx.moveTo(-rock.radius, -rock.radius * 0.4);
      ctx.lineTo(-rock.radius * 0.3, -rock.radius);
      ctx.lineTo(rock.radius * 0.8, -rock.radius * 0.5);
      ctx.lineTo(rock.radius, rock.radius * 0.4);
      ctx.lineTo(rock.radius * 0.2, rock.radius);
      ctx.lineTo(-rock.radius * 0.7, rock.radius * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawScanEffects(ctx, scan, time) {
  if (scan.active) {
    const t = scan.active.body;
    const sweep = time * 2.4;
    ctx.strokeStyle = 'rgba(122, 92, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 16, sweep, sweep + Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(201, 184, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 26, -sweep * 0.7, -sweep * 0.7 + Math.PI);
    ctx.stroke();
  }
  if (scan.landing) {
    const p = scan.landing;
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting && ship.fuel > 0) {
    const flick = 0.8 + Math.random() * 0.45;
    const flameLen = 26 * ship.flame * flick;
    const fg = ctx.createLinearGradient(-14, 0, -14 - flameLen, 0);
    fg.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    fg.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    fg.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flameLen, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long survey hull with swept wings and a gold stripe, readable at any zoom.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(4, -9);
  ctx.lineTo(-12, -16);
  ctx.lineTo(-8, -5);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-8, 5);
  ctx.lineTo(-12, 16);
  ctx.lineTo(4, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(-2, -2.5, 16, 5);
  ctx.fillStyle = '#2f6fb2';
  ctx.beginPath();
  ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(111, 227, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Speed streaks when moving fast.
  const speed = shipSpeed(ship);
  if (speed > 240) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.strokeStyle = 'rgba(223, 233, 255, 0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 10;
      const dir = Math.atan2(ship.vy, ship.vx);
      const px = Math.cos(dir + Math.PI / 2) * off;
      const py = Math.sin(dir + Math.PI / 2) * off;
      ctx.beginPath();
      ctx.moveTo(px - Math.cos(dir) * 30, py - Math.sin(dir) * 30);
      ctx.lineTo(px - Math.cos(dir) * (30 + speed * 0.12), py - Math.sin(dir) * (30 + speed * 0.12));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawAutopilotLine(ctx, ship) {
  if (!ship.autopilot) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(111, 227, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.autopilot.x, ship.autopilot.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(111, 227, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(ship.autopilot.x, ship.autopilot.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSelectionRing(ctx, body, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 6]);
  ctx.lineDashOffset = -time * 20;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius + 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawMinimap(ctx, sector, ship, selected) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = w / SECTOR_WIDTH;
  const sy = h / SECTOR_HEIGHT;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(4, 8, 18, 0.9)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(111, 227, 255, 0.3)';
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  for (const p of sector.planets) {
    ctx.fillStyle = p.landed ? '#ffd76a' : p.scanned ? '#6fe3ff' : '#8fa8c8';
    ctx.beginPath();
    ctx.arc(p.x * sx, p.y * sy, p.landed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of sector.anomalies) {
    ctx.fillStyle = a.scanned ? '#b9ff9e' : '#c9b8ff';
    ctx.fillRect(a.x * sx - 2.5, a.y * sy - 2.5, 5, 5);
  }
  ctx.fillStyle = '#6fe3ff';
  ctx.beginPath();
  ctx.arc(sector.home.x * sx, sector.home.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const d of sector.depots) {
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(d.x * sx - 3, d.y * sy - 3, 6, 6);
  }
  if (ship.autopilot) {
    ctx.strokeStyle = 'rgba(111, 227, 255, 0.6)';
    ctx.beginPath();
    ctx.moveTo(ship.x * sx, ship.y * sy);
    ctx.lineTo(ship.autopilot.x * sx, ship.autopilot.y * sy);
    ctx.stroke();
  }
  // Ship arrow.
  ctx.save();
  ctx.translate(ship.x * sx, ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4.5);
  ctx.lineTo(-5, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#8fa8c8';
  ctx.font = '9px "Segoe UI", Arial, sans-serif';
  ctx.fillText('KESTREL REACH', 6, 12);
}
