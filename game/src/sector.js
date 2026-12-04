// sector.js — builds the Kestrel Reach: one star sector holding a home station, twelve
// planets, three anomalies, two fuel depots, six salvage pods and three asteroid fields.
// Every body carries the facts the scan and landing systems need: what it is, what it
// yields, and the discovery text the log prints when a pilot finds it.

import { mulberry32, pickRandom, rangeRandom } from './random.js';

export const SECTOR_WIDTH = 4200;
export const SECTOR_HEIGHT = 2800;

const PLANET_TYPES = [
  { kind: 'garden', label: 'Garden world', colors: ['#3f9e5f', '#7ec850', '#2f7a4a'], yieldMin: 70, yieldMax: 120, survey: 8 },
  { kind: 'ocean', label: 'Ocean world', colors: ['#2f6fb2', '#4fa8e0', '#1d4a7a'], yieldMin: 60, yieldMax: 110, survey: 8 },
  { kind: 'desert', label: 'Desert world', colors: ['#c89a4a', '#e0b96a', '#8a6428'], yieldMin: 50, yieldMax: 100, survey: 8 },
  { kind: 'ice', label: 'Ice world', colors: ['#bfe3f2', '#7fb8d8', '#5a8fb0'], yieldMin: 50, yieldMax: 90, survey: 8 },
  { kind: 'volcanic', label: 'Volcanic world', colors: ['#8a2f1d', '#d8542f', '#3d1408'], yieldMin: 80, yieldMax: 130, survey: 9 },
  { kind: 'gas', label: 'Gas giant', colors: ['#c8a06a', '#a87a3f', '#e0c08a'], yieldMin: 90, yieldMax: 140, survey: 9 },
  { kind: 'crystal', label: 'Crystal world', colors: ['#9a6fd8', '#c9a8f2', '#5a3a8a'], yieldMin: 90, yieldMax: 150, survey: 10 },
  { kind: 'jungle', label: 'Jungle world', colors: ['#2f7a2f', '#5fae3f', '#1d4a1d'], yieldMin: 60, yieldMax: 110, survey: 8 },
  { kind: 'toxic', label: 'Toxic world', colors: ['#7a9e2f', '#a8c850', '#4a6428'], yieldMin: 70, yieldMax: 120, survey: 9 },
  { kind: 'barren', label: 'Barren rock', colors: ['#8a8a8a', '#b0b0b0', '#555555'], yieldMin: 30, yieldMax: 70, survey: 7 },
  { kind: 'storm', label: 'Storm world', colors: ['#6a5a8a', '#9a8ab8', '#3f3355'], yieldMin: 80, yieldMax: 130, survey: 9 },
  { kind: 'ringed', label: 'Ringed giant', colors: ['#b28a5a', '#d8b078', '#7a5a30'], yieldMin: 90, yieldMax: 140, survey: 9 },
];

const PLANET_NAMES = [
  'Kestrel Prime', 'Veil-3', 'Ember Hollow', 'Tideglass', 'Morrow Deep',
  'Cassia Minor', 'Hollow Star', 'Bracken Reach', 'Solenne', 'Pale Meridian',
  'Ashen Choir', 'Lantern Fall',
];

const DISCOVERY_LINES = {
  garden: ['Bioluminescent meadows stretch to the horizon. Pollen drifts like snow.', 'River deltas braid through amber grasslands. Something sings at dusk.'],
  ocean: ['A single ocean, no land at all. Storms the size of continents roll below.', 'Kelp forests glow in the shallows. The water tastes of salt and iron.'],
  desert: ['Dunes like frozen waves. A buried riverbed hints at a wetter past.', 'Glass spires rise from the sand, humming in the wind.'],
  ice: ['Glaciers grind over black rock. Geysers of steam crack the frozen plains.', 'Under the ice, a dark sea moves. The sonar says it is warm.'],
  volcanic: ['Lava rivers braid the basalt flats. The ground trembles every few minutes.', 'Obsidian cliffs ring a caldera lake of fire. Rich ore veins everywhere.'],
  gas: ['Band after band of cloud, each a different amber. Lightning never stops.', 'The upper clouds hide floating icebergs of frozen ammonia.'],
  crystal: ['The whole surface is one geode. Light bends in colours with no names.', 'Crystal forests chime when the wind passes. Each shard is pure ore.'],
  jungle: ['Canopy three hundred metres deep. The air is thick with spores and calls.', 'Vines as wide as roads. A ruined arch, older than any chart, stands in the green.'],
  toxic: ['Acid rain hisses on the hull. The fog glows faintly green at night.', 'Spore clouds drift over sulphur flats. The filters earn their keep here.'],
  barren: ['Grey dust, grey rock, grey sky. A crater holds a vein of rare metals.', 'Nothing lives here. That is exactly why the ore is untouched.'],
  storm: ['Winds of four hundred kilometres an hour. The eye of the storm is calm and strange.', 'Lightning walks the plains in sheets. The sensors love it here.'],
  ringed: ['Rings of ice and stone, wide as a moon. Shepherd moons herd the debris.', 'The ring shadow paints a dark band across the equator. Beautiful and rich.'],
};

const ANOMALIES = [
  { name: 'Derelict Ark "Vesper"', label: 'Derelict ark', blurb: 'A generation ship, dark for a century. Its log core is intact and priceless.' },
  { name: 'Signal Source X-9', label: 'Unknown signal', blurb: 'A repeating prime-number burst from empty space. Someone, or something, is counting.' },
  { name: 'Comet Aurelia', label: 'Comet', blurb: 'A bright wanderer trailing frozen volatiles. Its tail sparkles with rare ice.' },
];

export function buildSector() {
  const rng = mulberry32(20261204);
  const planets = [];
  const used = [];

  function placeFar(minGap) {
    for (let tries = 0; tries < 400; tries++) {
      const x = rangeRandom(rng, 260, SECTOR_WIDTH - 260);
      const y = rangeRandom(rng, 260, SECTOR_HEIGHT - 260);
      let ok = true;
      for (const p of used) {
        const dx = p.x - x;
        const dy = p.y - y;
        if (dx * dx + dy * dy < minGap * minGap) { ok = false; break; }
      }
      if (ok) { used.push({ x, y }); return { x, y }; }
    }
    return { x: rangeRandom(rng, 300, SECTOR_WIDTH - 300), y: rangeRandom(rng, 300, SECTOR_HEIGHT - 300) };
  }

  for (let i = 0; i < PLANET_TYPES.length; i++) {
    const type = PLANET_TYPES[i];
    const pos = placeFar(430);
    const yieldCredits = Math.round(rangeRandom(rng, type.yieldMin, type.yieldMax));
    planets.push({
      id: 'planet-' + i,
      name: PLANET_NAMES[i],
      kind: type.kind,
      label: type.label,
      x: pos.x,
      y: pos.y,
      radius: type.kind === 'gas' || type.kind === 'ringed' ? rangeRandom(rng, 64, 84) : rangeRandom(rng, 38, 58),
      colors: type.colors,
      yieldCredits,
      surveyValue: type.survey,
      hasRings: type.kind === 'ringed' || type.kind === 'gas',
      moons: rng() < 0.5 ? 1 : 0,
      discovery: pickRandom(rng, DISCOVERY_LINES[type.kind]),
      scanned: false,
      landed: false,
      orbitAngle: rng() * Math.PI * 2,
      orbitSpeed: rangeRandom(rng, 0.02, 0.08),
    });
  }

  const anomalies = ANOMALIES.map((a, i) => {
    const pos = placeFar(420);
    return {
      id: 'anomaly-' + i,
      name: a.name,
      label: a.label,
      blurb: a.blurb,
      x: pos.x,
      y: pos.y,
      radius: 30,
      scanned: false,
      surveyValue: 6,
      yieldCredits: 60 + i * 25,
    };
  });

  const home = { x: 420, y: SECTOR_HEIGHT / 2, radius: 46 };
  used.push({ x: home.x, y: home.y });

  const depots = [];
  for (let i = 0; i < 2; i++) {
    const pos = placeFar(420);
    depots.push({ id: 'depot-' + i, name: i === 0 ? 'Depot Halcyon' : 'Depot Wayfarer', x: pos.x, y: pos.y, radius: 34 });
  }

  const pods = [];
  for (let i = 0; i < 6; i++) {
    const pos = placeFar(300);
    pods.push({ id: 'pod-' + i, x: pos.x, y: pos.y, radius: 14, taken: false, value: 15 + Math.floor(rng() * 20) });
  }

  const fields = [];
  for (let i = 0; i < 3; i++) {
    const pos = placeFar(520);
    const rocks = [];
    for (let r = 0; r < 26; r++) {
      rocks.push({
        x: pos.x + rangeRandom(rng, -260, 260),
        y: pos.y + rangeRandom(rng, -180, 180),
        radius: rangeRandom(rng, 10, 30),
        spin: rangeRandom(rng, -0.4, 0.4),
        angle: rng() * Math.PI * 2,
        shade: rangeRandom(rng, 0.55, 1),
      });
    }
    fields.push({ id: 'field-' + i, x: pos.x, y: pos.y, rocks });
  }

  const stars = [];
  for (let i = 0; i < 560; i++) {
    stars.push({
      x: rng() * SECTOR_WIDTH,
      y: rng() * SECTOR_HEIGHT,
      size: rangeRandom(rng, 0.8, 2.6),
      twinkle: rangeRandom(rng, 0.5, 1),
      layer: rng() < 0.6 ? 0 : 1,
      bright: rng() < 0.08,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: rangeRandom(rng, 200, SECTOR_WIDTH - 200),
      y: rangeRandom(rng, 200, SECTOR_HEIGHT - 200),
      radius: rangeRandom(rng, 320, 640),
      hue: pickRandom(rng, [210, 265, 190, 320, 25]),
      alpha: rangeRandom(rng, 0.08, 0.15),
    });
  }

  return { planets, anomalies, home, depots, pods, fields, stars, nebulae };
}

export function totalSurveyValue(sector) {
  let total = 0;
  for (const p of sector.planets) total += p.surveyValue;
  for (const a of sector.anomalies) total += a.surveyValue;
  return total;
}

export function chartedSurvey(sector) {
  let done = 0;
  for (const p of sector.planets) {
    if (p.scanned) done += p.surveyValue * 0.6;
    if (p.landed) done += p.surveyValue * 0.4;
  }
  for (const a of sector.anomalies) if (a.scanned) done += a.surveyValue;
  return done;
}
