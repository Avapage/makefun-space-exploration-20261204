// hud.js — the DOM face of Starlight Charter: meters, the discovery log, the target
// card, toasts and the end screens. The canvas draws the world; this module tells the
// pilot what the world means.

import { formatClock } from './random.js';

export function bindHud() {
  return {
    hud: document.getElementById('hud'),
    fuelFill: document.getElementById('fuelFill'),
    fuelText: document.getElementById('fuelText'),
    hullFill: document.getElementById('hullFill'),
    hullText: document.getElementById('hullText'),
    creditsText: document.getElementById('creditsText'),
    surveyText: document.getElementById('surveyText'),
    clockText: document.getElementById('clockText'),
    objectiveText: document.getElementById('objectiveText'),
    logList: document.getElementById('logList'),
    targetCard: document.getElementById('targetCard'),
    targetName: document.getElementById('targetName'),
    targetInfo: document.getElementById('targetInfo'),
    targetHint: document.getElementById('targetHint'),
    toast: document.getElementById('toast'),
    scanMeter: document.getElementById('scanMeter'),
    scanLabel: document.getElementById('scanLabel'),
    scanFill: document.getElementById('scanFill'),
    titleScreen: document.getElementById('titleScreen'),
    pauseScreen: document.getElementById('pauseScreen'),
    endScreen: document.getElementById('endScreen'),
    endTitle: document.getElementById('endTitle'),
    endText: document.getElementById('endText'),
    endStats: document.getElementById('endStats'),
  };
}

export function updateMeters(el, ship, surveyPct, clockSeconds) {
  el.fuelFill.style.width = ship.fuel.toFixed(1) + '%';
  el.fuelFill.classList.toggle('low', ship.fuel < 25);
  el.fuelText.textContent = String(Math.floor(ship.fuel));
  el.hullFill.style.width = ship.hull.toFixed(1) + '%';
  el.hullFill.classList.toggle('low', ship.hull < 30);
  el.hullText.textContent = String(Math.floor(ship.hull));
  el.creditsText.textContent = String(ship.credits);
  el.surveyText.textContent = Math.floor(surveyPct) + '%';
  el.clockText.textContent = formatClock(clockSeconds);
}

export function renderLog(el, log) {
  const html = log.map((entry) => {
    const label = entry.kind === 'scan' ? 'SCAN' : entry.kind === 'land' ? 'LAND' : entry.kind === 'find' ? 'FIND' : entry.kind === 'warn' ? 'ALERT' : 'NOTE';
    return '<div class="log-entry"><span class="log-time">' + formatClock(entry.time) + '</span>' +
      '<span class="log-kind ' + entry.kind + '">' + label + '</span>' +
      '<span class="log-text">' + escapeHtml(entry.text) + '</span></div>';
  }).join('');
  el.logList.innerHTML = html || '<div class="log-entry"><span class="log-text">No discoveries yet. Fly to a world and press E to scan it.</span></div>';
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

let toastTimer = 0;
export function showToast(el, text, ms) {
  el.toast.textContent = text;
  el.toast.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.toast.classList.add('hidden'), ms || 3400);
}

export function showTargetCard(el, body, extra) {
  el.targetCard.classList.remove('hidden');
  el.targetName.textContent = body.name;
  el.targetInfo.textContent = extra.info;
  el.targetHint.textContent = extra.hint;
}

export function hideTargetCard(el) {
  el.targetCard.classList.add('hidden');
}

export function showScanMeter(el, label, progress) {
  el.scanMeter.classList.remove('hidden');
  el.scanLabel.textContent = label;
  el.scanFill.style.width = Math.round(progress * 100) + '%';
}

export function hideScanMeter(el) {
  el.scanMeter.classList.add('hidden');
}

export function showEndScreen(el, title, text, stats) {
  el.endTitle.textContent = title;
  el.endText.textContent = text;
  el.endStats.innerHTML = stats.map((s) =>
    '<div><div class="num">' + escapeHtml(String(s.value)) + '</div><div class="cap">' + escapeHtml(s.label) + '</div></div>').join('');
  el.endScreen.classList.remove('hidden');
}
