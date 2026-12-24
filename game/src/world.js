// Chartlight Archipelago — the world itself: islands, landmarks, people,
// pickups and the six-quest voyage. Pure data plus small geometry helpers;
// main.js owns the living state, render.js draws what is described here.

export const WORLD = { w: 3600, h: 2400 };

// Seven charted islands. Each is an ellipse with a wobbled coastline; the
// same test decides where feet may walk and where a hull may float.
export const ISLANDS = [
  { id: 'brineport', name: 'Brineport Isle', x: 720, y: 1480, rx: 540, ry: 350, grass: '#58b368', deep: '#3e9455', sand: '#f2d492', seed: 11 },
  { id: 'gullcap', name: 'Gullcap Isle', x: 680, y: 520, rx: 450, ry: 300, grass: '#6abe6e', deep: '#4aa35e', sand: '#f6dd9e', seed: 23 },
  { id: 'tides', name: 'Isle of Tides', x: 1780, y: 560, rx: 540, ry: 330, grass: '#4fb08a', deep: '#37916f', sand: '#eed9a4', seed: 37 },
  { id: 'lantern', name: 'Lantern Rock', x: 2900, y: 680, rx: 470, ry: 310, grass: '#7ab648', deep: '#5d9438', sand: '#f2d492', seed: 41 },
  { id: 'sunpalm', name: 'Sunpalm Isle', x: 1820, y: 1780, rx: 580, ry: 350, grass: '#67c25e', deep: '#4da34e', sand: '#f8e3a1', seed: 53 },
  { id: 'mistral', name: 'Mistral Isle', x: 2980, y: 1720, rx: 490, ry: 330, grass: '#55ad7d', deep: '#3f9066', sand: '#ecd6a0', seed: 67 },
  { id: 'tower', name: "Cartographer's Rest", x: 1780, y: 1180, rx: 300, ry: 210, grass: '#74c06a', deep: '#57a050', sand: '#f4dc9c', seed: 71 },
];

// Coastline wobble: a few sine harmonics per island, fixed by its seed, so
// the drawn shore and the walkable shore are the same shore.
export function coastRadius(isle, angle) {
  const s = isle.seed;
  return 1
    + 0.055 * Math.sin(angle * 3 + s)
    + 0.04 * Math.sin(angle * 5 + s * 2.7)
    + 0.025 * Math.sin(angle * 8 + s * 5.1);
}

export function islandAt(x, y, shrink = 0) {
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dy = y - isle.y;
    const angle = Math.atan2(dy / isle.ry, dx / isle.rx);
    const r = coastRadius(isle, angle);
    const nx = dx / (isle.rx * r), ny = dy / (isle.ry * r);
    if (nx * nx + ny * ny <= (1 - shrink) * (1 - shrink)) return isle;
  }
  return null;
}

export const isLand = (x, y) => islandAt(x, y, 0.015) !== null;

// Docks: planks reaching into the sea. Feet may stand on a dock, and a boat
// may nose up to one, which is where boarding and landing happen.
export const DOCKS = [
  { id: 'brineport-dock', isle: 'brineport', x: 720, y: 1905, angle: Math.PI / 2, len: 150, label: 'Brineport Harbor' },
  { id: 'gullcap-dock', isle: 'gullcap', x: 760, y: 855, angle: Math.PI / 2, len: 130, label: 'Gullcap Landing' },
  { id: 'tides-dock', isle: 'tides', x: 1720, y: 925, angle: Math.PI / 2, len: 130, label: 'Temple Steps Dock' },
  { id: 'lantern-dock', isle: 'lantern', x: 2820, y: 1030, angle: Math.PI / 2, len: 130, label: 'Lantern Rock Dock' },
  { id: 'sunpalm-dock', isle: 'sunpalm', x: 1760, y: 1400, angle: -Math.PI / 2, len: 130, label: 'Sunpalm Market Dock' },
  { id: 'mistral-dock', isle: 'mistral', x: 2920, y: 1360, angle: -Math.PI / 2, len: 130, label: 'Mistral Shrine Dock' },
  { id: 'tower-dock', isle: 'tower', x: 1780, y: 1425, angle: Math.PI / 2, len: 110, label: "Cartographer's Dock" },
];

export function onDock(x, y) {
  for (const d of DOCKS) {
    const ex = d.x + Math.cos(d.angle) * d.len;
    const ey = d.y + Math.sin(d.angle) * d.len;
    const vx = ex - d.x, vy = ey - d.y;
    const t = Math.max(0, Math.min(1, ((x - d.x) * vx + (y - d.y) * vy) / (vx * vx + vy * vy)));
    const px = d.x + vx * t, py = d.y + vy * t;
    if ((x - px) ** 2 + (y - py) ** 2 < 46 * 46) return d;
  }
  return null;
}

export const walkable = (x, y) => isLand(x, y) || onDock(x, y) !== null;
export const floatable = (x, y) => !islandAt(x, y, -0.01) || onDock(x, y) !== null;

// Landmarks the chart names and the horizon promises.
export const LANDMARKS = [
  { id: 'harbor', kind: 'harbor', name: 'Brineport Harbor', x: 720, y: 1760, isle: 'brineport' },
  { id: 'village', kind: 'village', name: 'Brineport Village', x: 600, y: 1400, isle: 'brineport' },
  { id: 'gullcap-light', kind: 'lighthouse', name: 'Gullcap Lighthouse', x: 560, y: 380, isle: 'gullcap', beacon: 0 },
  { id: 'temple', kind: 'temple', name: 'Temple of Tides', x: 1840, y: 480, isle: 'tides' },
  { id: 'lantern-light', kind: 'lighthouse', name: 'Lantern Rock Lighthouse', x: 2960, y: 540, isle: 'lantern', beacon: 1 },
  { id: 'market', kind: 'market', name: 'Sunpalm Market', x: 1880, y: 1680, isle: 'sunpalm' },
  { id: 'shrine', kind: 'shrine', name: 'Mistral Wind Shrine', x: 3040, y: 1620, isle: 'mistral', beacon: 2 },
  { id: 'tower', kind: 'tower', name: "Cartographer's Tower", x: 1780, y: 1120, isle: 'tower' },
  { id: 'falls', kind: 'falls', name: 'Whisper Falls', x: 1520, y: 640, isle: 'tides' },
  { id: 'grove', kind: 'grove', name: 'Sunpalm Grove', x: 2140, y: 1880, isle: 'sunpalm' },
];

// Houses, stalls and sheds, placed by hand so villages read as villages.
export const HOUSES = [
  { x: 500, y: 1330, w: 86, h: 62, wall: '#fff3d6', roof: '#c95f3d' },
  { x: 640, y: 1310, w: 78, h: 58, wall: '#ffe9c9', roof: '#b84a32' },
  { x: 790, y: 1360, w: 92, h: 64, wall: '#fdf6e3', roof: '#d97742' },
  { x: 540, y: 1500, w: 76, h: 56, wall: '#fff3d6', roof: '#a8573a' },
  { x: 860, y: 1520, w: 82, h: 60, wall: '#ffe9c9', roof: '#c95f3d' },
  { x: 980, y: 1420, w: 74, h: 54, wall: '#fdf6e3', roof: '#b84a32' },
  { x: 800, y: 560, w: 80, h: 58, wall: '#fff3d6', roof: '#3f7f8c' },
  { x: 920, y: 640, w: 72, h: 54, wall: '#ffe9c9', roof: '#356b78' },
  { x: 420, y: 560, w: 70, h: 52, wall: '#fdf6e3', roof: '#3f7f8c' },
  { x: 2050, y: 560, w: 78, h: 56, wall: '#e8f4e4', roof: '#4d8f6a' },
  { x: 1600, y: 420, w: 72, h: 52, wall: '#fff3d6', roof: '#4d8f6a' },
  { x: 2720, y: 700, w: 80, h: 58, wall: '#ffe9c9', roof: '#8c4a6b' },
  { x: 3120, y: 760, w: 74, h: 54, wall: '#fff3d6', roof: '#7a3f5e' },
  { x: 1720, y: 1800, w: 84, h: 60, wall: '#fff3d6', roof: '#d97742' },
  { x: 2020, y: 1760, w: 78, h: 56, wall: '#ffe9c9', roof: '#c95f3d' },
  { x: 1640, y: 1940, w: 72, h: 52, wall: '#fdf6e3', roof: '#b84a32' },
  { x: 2220, y: 1700, w: 76, h: 54, wall: '#fff3d6', roof: '#d97742' },
  { x: 2820, y: 1820, w: 78, h: 56, wall: '#e8f4e4', roof: '#356b78' },
  { x: 3180, y: 1840, w: 72, h: 52, wall: '#fff3d6', roof: '#3f7f8c' },
  { x: 1640, y: 1240, w: 70, h: 50, wall: '#ffe9c9', roof: '#6b5b95' },
];

// People with names, posts and something to say. `quest` ties a person to a
// step of the voyage; everyone else still talks, because ports gossip.
export const NPCS = [
  { id: 'mara', name: 'Mara Vane', role: 'Harbor Master', x: 700, y: 1700, cloak: '#b84a32', hair: '#4a2c1a', quest: 0 },
  { id: 'pip', name: 'Pip', role: 'Fisher Kid', x: 820, y: 1820, cloak: '#e9b44c', hair: '#222222', wander: 90 },
  { id: 'finn', name: 'Keeper Finn', role: 'Gullcap Lighthouse', x: 620, y: 470, cloak: '#356b78', hair: '#d8d8d8', quest: 2 },
  { id: 'sela', name: 'Oracle Sela', role: 'Temple of Tides', x: 1840, y: 600, cloak: '#4d8f6a', hair: '#1d3b2a', quest: 4 },
  { id: 'boro', name: 'Boro', role: 'Oil Merchant', x: 1880, y: 1760, cloak: '#d97742', hair: '#3a2410', quest: 5 },
  { id: 'ines', name: 'Ines Quill', role: 'Master Cartographer', x: 1720, y: 1200, cloak: '#6b5b95', hair: '#8a5a2b', wander: 70 },
  { id: 'tova', name: 'Tova', role: 'Lantern Keeper', x: 2880, y: 640, cloak: '#8c4a6b', hair: '#f2e3c9', quest: 5 },
  { id: 'jun', name: 'Jun', role: 'Wind Reader', x: 2980, y: 1720, cloak: '#2e7d6b', hair: '#20242c', wander: 110 },
  { id: 'alba', name: 'Alba', role: 'Baker', x: 620, y: 1460, cloak: '#e58e6b', hair: '#6b3a1f', wander: 80 },
  { id: 'rurik', name: 'Rurik', role: 'Ferryman', x: 1500, y: 800, cloak: '#546e7a', hair: '#111111', sailRoute: [[1500, 800], [2350, 900], [1500, 800]] },
];

// Chart shards: the torn pieces of the old sea-chart, glinting where they fell.
export const SHARDS = [
  { x: 420, y: 1240 }, { x: 1020, y: 1300 }, { x: 920, y: 1660 },
  { x: 380, y: 640 }, { x: 900, y: 420 }, { x: 1500, y: 460 },
  { x: 2200, y: 700 }, { x: 2680, y: 520 }, { x: 3260, y: 620 },
  { x: 1500, y: 1960 }, { x: 2300, y: 1960 }, { x: 3300, y: 1900 },
  { x: 1780, y: 1020 }, { x: 2900, y: 1500 },
];

// Tide herbs for the Temple, oil barrels for the great lantern.
export const HERBS = [
  { x: 1580, y: 700 }, { x: 2050, y: 720 }, { x: 1960, y: 360 }, { x: 1420, y: 560 },
];
export const OIL = [
  { x: 1800, y: 1860 }, { x: 1980, y: 1880 }, { x: 1620, y: 1720 },
];

// Shells and coin caches: the small rewards for choosing the long way round.
export const SHELLS = [
  [300, 1560], [1100, 1600], [560, 1780], [980, 1180], [340, 420], [1020, 700],
  [1360, 760], [2260, 520], [2520, 860], [3220, 900], [1400, 2060], [2380, 1600],
  [2620, 1960], [3360, 1620], [1960, 1300], [1560, 1080],
].map(([x, y]) => ({ x, y }));

// Pinch crabs guard the beaches. They are not evil; they are territorial.
export const CRABS = [
  { x: 460, y: 1620 }, { x: 1040, y: 1480 }, { x: 500, y: 700 }, { x: 980, y: 500 },
  { x: 1560, y: 820 }, { x: 2140, y: 820 }, { x: 2760, y: 900 }, { x: 3180, y: 560 },
  { x: 1520, y: 2000 }, { x: 2260, y: 1980 }, { x: 2720, y: 1980 }, { x: 3260, y: 1780 },
];

// The voyage: six quests that teach feet, then sail, then the whole chart.
export const QUESTS = [
  {
    title: 'The Harbor Master\'s Chart',
    text: 'Walk south to Brineport Harbor and speak with Harbor Master Mara.',
    target: { x: 700, y: 1700, label: 'Mara Vane' },
  },
  {
    title: 'Three Torn Shards',
    text: 'Collect 3 Chart Shards glinting around Brineport Isle.',
    target: { x: 420, y: 1240, label: 'Chart Shard' },
    need: { item: 'shards', count: 3 },
  },
  {
    title: 'A Letter Across the Water',
    text: 'Board your skiff (E), sail north to Gullcap, deliver Mara\'s letter to Keeper Finn.',
    target: { x: 620, y: 470, label: 'Keeper Finn' },
  },
  {
    title: 'Mend the Gullcap Beacon',
    text: 'Chop 3 Timber from Gullcap pines (E), then repair the lighthouse.',
    target: { x: 560, y: 380, label: 'Gullcap Lighthouse' },
    need: { item: 'timber', count: 3 },
  },
  {
    title: 'Herbs for the Temple of Tides',
    text: 'Sail east to the Isle of Tides, gather 3 Tide Herbs, and bring them to Oracle Sela.',
    target: { x: 1840, y: 600, label: 'Oracle Sela' },
    need: { item: 'herbs', count: 3 },
  },
  {
    title: 'Light the Lantern Rock',
    text: 'Fetch 2 Lantern Oil from Sunpalm Market, sail to Lantern Rock, and light the great lighthouse with Tova.',
    target: { x: 2960, y: 540, label: 'Lantern Rock Lighthouse' },
    need: { item: 'oil', count: 2 },
  },
];

// Suggested sea routes, drawn dashed on the water and the chart alike.
export const ROUTES = [
  [[720, 2050], [700, 1300], [760, 990]],
  [[760, 990], [1200, 900], [1720, 1060]],
  [[1720, 1060], [2300, 980], [2820, 1160]],
  [[720, 2050], [1200, 1900], [1760, 1560]],
  [[1760, 1560], [2350, 1500], [2920, 1520]],
  [[1780, 1540], [1780, 1180]],
];

// Deterministic scatter so every visit finds the same trees in the same soil.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function scatterTrees() {
  const trees = [];
  for (const isle of ISLANDS) {
    const rnd = seededRandom(isle.seed * 977 + 13);
    const want = Math.round((isle.rx * isle.ry) / 9800);
    let placed = 0, guard = 0;
    while (placed < want && guard++ < want * 30) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 0.88;
      const x = isle.x + Math.cos(a) * isle.rx * r;
      const y = isle.y + Math.sin(a) * isle.ry * r;
      if (!isLand(x, y)) continue;
      if (HOUSES.some(h => Math.abs(h.x - x) < 95 && Math.abs(h.y - y) < 85)) continue;
      if (LANDMARKS.some(l => (l.x - x) ** 2 + (l.y - y) ** 2 < 150 ** 2)) continue;
      if (trees.some(t => (t.x - x) ** 2 + (t.y - y) ** 2 < 84 ** 2)) continue;
      const palm = isle.id === 'sunpalm' || (isle.id === 'brineport' && rnd() < 0.25);
      trees.push({ x, y, kind: palm ? 'palm' : (rnd() < 0.45 ? 'pine' : 'oak'), s: 0.68 + rnd() * 0.42, hue: rnd(), chopped: 0 });
      placed++;
    }
  }
  return trees;
}

export function scatterRocksAndFlowers() {
  const rocks = [], flowers = [];
  for (const isle of ISLANDS) {
    const rnd = seededRandom(isle.seed * 331 + 7);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2, r = 0.55 + rnd() * 0.42;
      const x = isle.x + Math.cos(a) * isle.rx * r;
      const y = isle.y + Math.sin(a) * isle.ry * r;
      if (isLand(x, y)) rocks.push({ x, y, s: 8 + rnd() * 20, a: rnd() * 3 });
    }
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.9;
      const x = isle.x + Math.cos(a) * isle.rx * r;
      const y = isle.y + Math.sin(a) * isle.ry * r;
      if (isLand(x, y)) flowers.push({ x, y, c: ['#ffd166', '#ff8fab', '#ffffff', '#c39bd3'][i % 4] });
    }
  }
  return { rocks, flowers };
}
