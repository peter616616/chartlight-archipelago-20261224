// Chartlight Archipelago — the living game. Wren walks seven islands and
// sails a skiff between their ports, following a six-quest voyage that
// relights the beacons. This module owns state, movement, quests,
// dialogue and the frame loop; world.js describes the place, render.js
// paints it, hud.js draws the chart-table layer over it.

import {
  WORLD, ISLANDS, LANDMARKS, HOUSES, NPCS, SHARDS, HERBS, OIL, SHELLS,
  CRABS, QUESTS, DOCKS, walkable, floatable, islandAt, scatterTrees,
  scatterRocksAndFlowers,
} from './world.js';
import {
  drawSea, drawIsland, drawPaths, drawDock, drawHouse, drawTree,
  drawLandmark, drawPerson, drawBoat, drawCrab, drawPickup,
  drawObjectiveMarker, drawCloudsAndBirds, drawAtmosphere, label,
  clamp, dist, daylight, setWorldZoom,
} from './render.js';
import {
  drawQuestCard, drawClockCompass, drawMinimap, drawResources,
  drawModeBadge, drawPrompt, drawToast, drawDialogue, drawFullMap,
  drawStartScreen, drawHelp, drawPause, drawVictory,
} from './hud.js';
import { createInput } from './input.js';
import { sfx, setSoundEnabled, soundEnabled } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let viewW = 1280, viewH = 800;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- state
function freshState() {
  const { rocks, flowers } = scatterRocksAndFlowers();
  return {
    screen: 'start', // start | play | won
    time: 0, elapsed: 0,
    hour: 9.2, day: 1,
    weather: 'Clear', weatherTimer: 80, weatherStep: 0,
    windAngle: -0.6, windLabel: 'SW breeze',
    mode: 'foot',
    player: { x: 640, y: 1560, vx: 0, vy: 0, speed: 0, heading: Math.PI / 2, walk: 0, face: 1 },
    boat: { x: 720, y: 2020, vx: 0, vy: 0, speed: 0, heading: -Math.PI / 2 },
    camera: { x: WORLD.w / 2, y: WORLD.h / 2, zoom: 0.42 },
    quest: 0,
    bag: { shards: 0, timber: 0, oil: 0, herbs: 0, coins: 12 },
    hp: 5, maxHp: 5, stamina: 1, hurtCooldown: 0,
    xp: 0, level: 1,
    litBeacons: [false, false, false],
    trees: scatterTrees(),
    rocks, flowers,
    shards: SHARDS.map(s => ({ ...s, taken: false })),
    herbs: HERBS.map(s => ({ ...s, taken: false })),
    oil: OIL.map(s => ({ ...s, taken: false })),
    shells: SHELLS.map(s => ({ ...s, taken: false })),
    crabs: CRABS.map((c, i) => ({ ...c, homeX: c.x, homeY: c.y, phase: i * 1.7 })),
    npcs: NPCS.map(n => ({ ...n, homeX: n.x, homeY: n.y, walk: 0, face: 1, routeT: 0 })),
    waypoint: null,
    objective: null,
    prompt: '',
    dialogue: null,
    toast: null,
    showMap: false, showHelp: false, paused: false,
    discovered: new Set(),
    flags: {},
    shot: false,
  };
}
let state = freshState();

function toast(text, seconds = 3.4) {
  state.toast = { text, until: state.time + seconds };
  statusEl.textContent = text;
}

function gainXp(amount) {
  state.xp += amount;
  const newLevel = 1 + Math.floor(state.xp / 100);
  if (newLevel > state.level) {
    state.level = newLevel;
    state.hp = state.maxHp;
    toast(`✦ Cartographer level ${newLevel}! The chart grows clearer.`, 4);
    sfx.quest();
  }
}

function advanceQuest(next, message) {
  state.quest = next;
  gainXp(40);
  if (message) toast(message, 4.2);
  sfx.quest();
  const q = QUESTS[next];
  statusEl.textContent = q ? `${q.title}. ${q.text}` : 'The chart is complete.';
}

// ------------------------------------------------------------- dialogue
const CHATTER = {
  mara: ['Mind the pinch crabs on the south beach, Wren. They owe me money and they know it.',
    'A chart is a promise you make to strangers. Keep it honest.'],
  pip: ['I caught a fish THIS big. It got away, but the story stayed.',
    'Your skiff is faster than Rurik\'s ferry. Don\'t tell Rurik.'],
  finn: ['Gulls nest in the lamp room again. We have an arrangement: they watch, I snore.',
    'Wind smells of rain from the west. Or soup. Hard to tell up here.'],
  sela: ['The tide writes, the tide erases. We just read quickly.',
    'Herbs, patience, and a dry pair of socks. That is the whole religion.'],
  boro: ['Lantern oil! Finest in Sunpalm. Smells like oranges and destiny.',
    'Buy two barrels, get a story free. The story is also about oil.'],
  ines: ['I charted these isles forty years ago. The sea has been editing me ever since.',
    'Your hand is steadier than mine was. The tower is yours when you want it.'],
  tova: ['I polish the great lens every dawn. One day it will shine back.',
    'Lantern Rock is lonely, but the view pays the rent.'],
  jun: ['The Mistral wind turns clockwise before a squall. Sailors call it Jun\'s warning. I call it Tuesday.',
    'The shrine flame leans toward whoever needs it most. Today it leans east.'],
  alba: ['Fresh rolls! Walking the whole archipelago burns a heroic number of calories.',
    'Mara pretends not to like my cinnamon knots. Mara is a liar.'],
  rurik: ['Ferry\'s full of nobody today. The sea provides, the sea also naps.'],
};

function say(npc, lines, onDone) {
  state.dialogue = {
    name: npc.name, role: npc.role, color: npc.cloak,
    lines, index: 0, line: lines[0], onDone,
  };
  sfx.talk();
}

function advanceDialogue() {
  const d = state.dialogue;
  if (!d) return;
  d.index++;
  if (d.index >= d.lines.length) {
    state.dialogue = null;
    if (d.onDone) d.onDone();
  } else {
    d.line = d.lines[d.index];
    sfx.talk();
  }
}

function talkTo(npc) {
  const q = state.quest;
  if (npc.id === 'mara' && q === 0) {
    say(npc, [
      'Wren! Good, you still have both boots. The storm tore the old sea-chart into shards and scattered them over my isle.',
      'Gather 3 Chart Shards, then take your skiff north to Gullcap. Keeper Finn needs this letter — and his beacon needs mending.',
      'Your chart (M) plots the route in red. Follow the star, trust the dashed line, and mind the crabs.',
    ], () => advanceQuest(1, '★ Quest updated: Three Torn Shards'));
    return;
  }
  if (npc.id === 'finn' && q === 2) {
    say(npc, [
      'A letter from Mara! Let me guess — "fix your beacon, you old gull." She has a poet\'s heart.',
      'The lamp frame cracked in the storm. Chop 3 Timber from the Gullcap pines (E by a tree) and we\'ll mend her together.',
    ], () => advanceQuest(3, '★ Quest updated: Mend the Gullcap Beacon'));
    return;
  }
  if (npc.id === 'sela' && q === 4 && state.bag.herbs >= 3) {
    say(npc, [
      'Three tide herbs, still cool from the shore. The Temple thanks you, cartographer.',
      'Watch the Mistral shrine across the water — temple flame answers shrine flame. One more light for your chart.',
      'Now the last leg: lantern oil from Sunpalm Market, then east to Lantern Rock. Tova is waiting for dawn.',
    ], () => {
      state.bag.herbs -= 3;
      state.litBeacons[2] = true;
      sfx.beacon();
      advanceQuest(5, '✦ The Mistral shrine flame kindles!');
    });
    return;
  }
  if (npc.id === 'sela' && q === 4) {
    say(npc, [`The rite needs 3 Tide Herbs from our shores. You carry ${state.bag.herbs}. They glow pale green where the falls mist lands.`]);
    return;
  }
  if (npc.id === 'boro' && q === 5 && !state.flags.boroOil) {
    say(npc, [
      'Lantern oil for the great Rock? For Wren the chart-maker — first barrel is on the house!',
      'Take one more from my dockside stock (walk over a barrel) and you\'ll have the two Tova needs.',
    ], () => {
      state.flags.boroOil = true;
      state.bag.oil += 1;
      toast('● +1 Lantern Oil from Boro');
      sfx.pickup();
    });
    return;
  }
  if (npc.id === 'tova' && q === 5 && state.bag.oil < 2) {
    say(npc, [`The great lens is polished and thirsty. It needs 2 barrels of Lantern Oil — you carry ${state.bag.oil}. Boro at Sunpalm Market keeps the good stock.`]);
    return;
  }
  const lines = CHATTER[npc.id] || ['Fine day for a chart.'];
  say(npc, [lines[Math.floor(state.time / 7 + npc.homeX) % lines.length]]);
}

// ------------------------------------------------------------ objective
function currentObjective() {
  const q = state.quest;
  const p = state.player;
  if (q >= QUESTS.length) return null;
  if (q === 1) {
    const left = state.shards.filter(s => !s.taken && islandAt(s.x, s.y)?.id === 'brineport');
    const near = left.sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
    if (near) return { x: near.x, y: near.y, label: 'Chart Shard' };
  }
  if (q === 2 && state.mode === 'foot') return { x: state.boat.x, y: state.boat.y, label: 'Your skiff — press E to board' };
  if (q === 3 && state.bag.timber < 3) {
    const trees = state.trees.filter(t => t.chopped <= 0 && islandAt(t.x, t.y)?.id === 'gullcap');
    const near = trees.sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
    if (near) return { x: near.x, y: near.y, label: 'Pine — chop Timber (E)' };
  }
  if (q === 4 && state.bag.herbs < 3) {
    const left = state.herbs.filter(s => !s.taken);
    const near = left.sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
    if (near) return { x: near.x, y: near.y, label: 'Tide Herb' };
  }
  if (q === 5 && state.bag.oil < 2) {
    if (state.mode === 'foot' && islandAt(p.x, p.y)?.id === 'sunpalm' && state.flags.boroOil) {
      const barrel = state.oil.filter(s => !s.taken)
        .sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
      if (barrel) return { x: barrel.x, y: barrel.y, label: 'Lantern Oil barrel' };
    }
    return { x: 1880, y: 1680, label: 'Sunpalm Market — Lantern Oil' };
  }
  const t = QUESTS[q].target;
  return { x: t.x, y: t.y, label: t.label };
}

// ----------------------------------------------------------- interaction
function nearest(list, x, y, maxD, filter = () => true) {
  let best = null, bestD = maxD;
  for (const item of list) {
    if (!filter(item)) continue;
    const d = dist(x, y, item.x, item.y);
    if (d < bestD) { best = item; bestD = d; }
  }
  return best;
}

function landingSpot() {
  const b = state.boat;
  const dock = nearest(DOCKS, b.x, b.y, 300);
  if (dock) return { x: dock.x, y: dock.y - Math.sign(Math.sin(dock.angle)) * 30, label: dock.label };
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = b.x + Math.cos(a) * 120, y = b.y + Math.sin(a) * 120;
    if (walkable(x, y)) return { x, y, label: 'the shore' };
  }
  return null;
}

function interact() {
  if (state.dialogue) { advanceDialogue(); return; }
  const p = state.player;
  if (state.mode === 'boat') {
    const spot = landingSpot();
    if (spot) {
      state.mode = 'foot';
      p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
      toast(`⚓ Landed at ${spot.label}`);
      sfx.splash();
      gainXp(4);
    } else {
      toast('Too far from shore to land — sail to a dock.');
    }
    return;
  }
  // Boarding beats talking when the skiff is beside you.
  if (dist(p.x, p.y, state.boat.x, state.boat.y) < 210) {
    state.mode = 'boat';
    p.x = state.boat.x; p.y = state.boat.y;
    toast('⛵ Aboard! WASD to sail, Shift for wind, E to land at a dock.');
    sfx.splash();
    gainXp(4);
    return;
  }
  const npc = nearest(state.npcs, p.x, p.y, 105, n => !n.sailRoute);
  if (npc) { talkTo(npc); return; }
  const light = nearest(LANDMARKS, p.x, p.y, 175, l => l.kind === 'lighthouse' || l.kind === 'shrine');
  if (light && light.id === 'gullcap-light' && state.quest === 3) {
    if (state.bag.timber >= 3) {
      state.bag.timber -= 3;
      state.litBeacons[0] = true;
      sfx.beacon();
      advanceQuest(4, '✦ Gullcap Lighthouse burns again! Next: Temple of Tides');
    } else {
      toast(`The lamp frame needs 3 Timber — you carry ${state.bag.timber}. Chop pines with E.`);
    }
    return;
  }
  if (light && light.id === 'lantern-light' && state.quest === 5) {
    if (state.bag.oil >= 2) {
      state.bag.oil -= 2;
      state.litBeacons[1] = true;
      state.quest = 6;
      state.screen = 'won';
      state.hour = Math.max(state.hour, 18.6);
      gainXp(80);
      sfx.beacon();
      setTimeout(() => sfx.win(), 350);
      toast('✦ Lantern Rock lit — the chart is complete!', 6);
      statusEl.textContent = 'Victory. Lantern Rock burns bright.';
    } else {
      toast(`The great lantern needs 2 Lantern Oil — you carry ${state.bag.oil}.`);
    }
    return;
  }
  if (light && light.kind === 'shrine' && !state.litBeacons[2]) {
    state.litBeacons[2] = true;
    sfx.beacon();
    toast('✦ You kindle the Mistral shrine flame.');
    gainXp(25);
    return;
  }
  const tree = nearest(state.trees, p.x, p.y, 92, t => t.chopped <= 0);
  if (tree) {
    tree.chopped = 28;
    state.bag.timber += 1;
    toast(`▬ +1 Timber (${state.bag.timber} carried)`);
    sfx.chop();
    gainXp(6);
    return;
  }
  toast('Nothing to do here — follow ★ on your chart (M).');
}

function computePrompt() {
  if (state.screen !== 'play' || state.dialogue || state.showMap || state.showHelp || state.paused) return '';
  const p = state.player;
  if (state.mode === 'boat') {
    const spot = landingSpot();
    return spot ? `E — Land at ${spot.label}` : 'Sail to a dock or shore, then E to land';
  }
  if (dist(p.x, p.y, state.boat.x, state.boat.y) < 210) return 'E — Board your skiff ⛵';
  const npc = nearest(state.npcs, p.x, p.y, 105, n => !n.sailRoute);
  if (npc) return `E — Talk to ${npc.name}, ${npc.role}`;
  const light = nearest(LANDMARKS, p.x, p.y, 175, l => l.kind === 'lighthouse' || l.kind === 'shrine');
  if (light) return `E — ${light.name}`;
  const tree = nearest(state.trees, p.x, p.y, 92, t => t.chopped <= 0);
  if (tree) return 'E — Chop timber';
  return '';
}

// -------------------------------------------------------------- pickups
function collectPickups() {
  if (state.mode !== 'foot') return;
  const p = state.player;
  const grab = (list, radius, onTake) => {
    for (const item of list) {
      if (!item.taken && dist(p.x, p.y, item.x, item.y) < radius) {
        item.taken = true;
        onTake(item);
      }
    }
  };
  grab(state.shards, 58, () => {
    state.bag.shards++;
    sfx.pickup(); gainXp(14);
    if (state.quest === 1 && state.bag.shards >= 3) {
      advanceQuest(2, '◆ Chart restored! Board your skiff and sail north to Gullcap.');
    } else toast(`◆ Chart Shard found (${state.bag.shards} total)`);
  });
  grab(state.herbs, 58, () => {
    state.bag.herbs++;
    sfx.pickup(); gainXp(10);
    toast(state.quest === 4
      ? `✿ Tide Herb (${Math.min(state.bag.herbs, 3)} of 3 for Oracle Sela)`
      : '✿ Tide Herb gathered');
  });
  grab(state.oil, 62, () => {
    state.bag.oil++;
    sfx.pickup(); gainXp(10);
    toast(`● Lantern Oil (${state.bag.oil} carried)`);
  });
  grab(state.shells, 52, () => {
    state.bag.coins += 5;
    sfx.coin(); gainXp(5);
    toast('◉ +5 coins from a shell cache');
  });
}

// ---------------------------------------------------------------- input
const input = createInput(canvas, {
  onClick(mx, my) {
    if (state.screen === 'start') { startVoyage(); return; }
    if (state.dialogue) { advanceDialogue(); return; }
    if (state.screen === 'won') {
      if (my > viewH / 2 + 200 && my < viewH / 2 + 290) restart();
      else { state.screen = 'play'; toast('The archipelago stays open. Sail free, cartographer.'); }
      return;
    }
    if (state.showMap || state.showHelp || state.paused) return;
    const cam = state.camera;
    const wx = cam.x + (mx - viewW / 2) / cam.zoom;
    const wy = cam.y + (my - viewH / 2) / cam.zoom;
    state.waypoint = { x: clamp(wx, 40, WORLD.w - 40), y: clamp(wy, 40, WORLD.h - 40) };
    const isle = islandAt(state.waypoint.x, state.waypoint.y);
    toast(`✦ Waypoint plotted${isle ? ` on ${isle.name}` : ' on open water'} — route redrawn`, 2.2);
    sfx.waypoint();
  },
  onZoom(factor) {
    if (state.screen === 'start') return;
    state.camera.zoom = clamp(state.camera.zoom * factor, 0.5, 1.4);
  },
});

function startVoyage() {
  state.screen = 'play';
  state.camera.zoom = 1.02;
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;
  toast('★ Quest 1: speak with Harbor Master Mara at the harbour, south of the village.', 4.5);
  sfx.quest();
}

function restart() {
  const shot = state.shot;
  state = freshState();
  state.shot = shot;
  startVoyage();
}

// --------------------------------------------------------------- update
function blockedByHouse(x, y) {
  return HOUSES.some(h => Math.abs(x - h.x) < h.w / 2 + 14 && Math.abs(y - h.y) < h.h / 2 + 16 && y < h.y + h.h / 2);
}

function moveFoot(dt) {
  const p = state.player;
  const axis = input.axis();
  const wantRun = input.running && state.stamina > 0.02;
  const dash = input.dashing && state.stamina > 0.25;
  let speed = wantRun ? 330 : 215;
  if (dash) { speed = 520; state.stamina -= dt * 0.55; }
  else if (wantRun && (axis.x || axis.y)) state.stamina -= dt * 0.22;
  else state.stamina = Math.min(1, state.stamina + dt * 0.16);
  p.vx = axis.x * speed;
  p.vy = axis.y * speed;
  p.speed = Math.hypot(p.vx, p.vy);
  if (p.speed > 0) {
    p.heading = Math.atan2(p.vy, p.vx);
    if (axis.x !== 0) p.face = axis.x > 0 ? 1 : -1;
    p.walk += dt * (wantRun || dash ? 15 : 11);
  }
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  if (walkable(nx, p.y) && !blockedByHouse(nx, p.y)) p.x = nx;
  if (walkable(p.x, ny) && !blockedByHouse(p.x, ny)) p.y = ny;
  p.x = clamp(p.x, 30, WORLD.w - 30);
  p.y = clamp(p.y, 30, WORLD.h - 30);
  // Resting near a dock or village mends crab pinches.
  const nearRest = nearest(DOCKS, p.x, p.y, 240) || nearest(HOUSES, p.x, p.y, 200);
  if (nearRest && state.hp < state.maxHp) {
    state.flags.healTimer = (state.flags.healTimer || 0) + dt;
    if (state.flags.healTimer > 2.4) {
      state.flags.healTimer = 0;
      state.hp++;
      toast('♥ Rested — a pinch mends.');
    }
  }
}

function moveBoat(dt) {
  const b = state.boat;
  const axis = input.axis();
  const windBoost = state.weather === 'Squall' ? 1.25 : state.weather === 'Breeze' ? 1.12 : 1;
  const gust = input.dashing ? 1.45 : 1;
  const top = (input.running ? 430 : 315) * windBoost * gust;
  const accel = 260;
  b.vx += axis.x * accel * dt;
  b.vy += axis.y * accel * dt;
  // Wind pushes gently along its own heading; water drag does the rest.
  b.vx += Math.cos(state.windAngle) * 14 * dt * windBoost;
  b.vy += Math.sin(state.windAngle) * 14 * dt * windBoost;
  const drag = Math.exp(-dt * (axis.x || axis.y ? 0.55 : 0.9));
  b.vx *= drag; b.vy *= drag;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > top) { b.vx *= top / sp; b.vy *= top / sp; }
  b.speed = Math.hypot(b.vx, b.vy);
  if (b.speed > 12) b.heading = Math.atan2(b.vy, b.vx);
  const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
  if (floatable(nx, b.y)) b.x = nx; else b.vx *= -0.25;
  if (floatable(b.x, ny)) b.y = ny; else b.vy *= -0.25;
  b.x = clamp(b.x, 60, WORLD.w - 60);
  b.y = clamp(b.y, 60, WORLD.h - 60);
  state.player.x = b.x;
  state.player.y = b.y;
  state.player.heading = b.heading;
  state.stamina = Math.min(1, state.stamina + dt * 0.1);
  if (state.waypoint && dist(b.x, b.y, state.waypoint.x, state.waypoint.y) < 90) {
    state.waypoint = null;
    toast('✦ Waypoint reached.');
    sfx.waypoint();
    gainXp(6);
  }
}

function updateWorld(dt) {
  // Clock and weather: a day is about eighteen minutes of sailing.
  if (!state.shot) {
    state.hour += dt / 45;
    if (state.hour >= 24) { state.hour -= 24; state.day++; toast(`☀ Day ${state.day} dawns over the archipelago.`); }
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.weatherStep++;
      const cycle = ['Clear', 'Breeze', 'Clear', 'Breeze', 'Squall', 'Clear'];
      state.weather = cycle[state.weatherStep % cycle.length];
      state.weatherTimer = state.weather === 'Squall' ? 42 : 85;
      const winds = [[-0.6, 'SW breeze'], [0.4, 'W breeze'], [-2.2, 'NE breeze'], [2.6, 'SE squall wind']];
      const [angle, labelText] = winds[state.weatherStep % winds.length];
      state.windAngle = angle;
      state.windLabel = state.weather === 'Squall' ? 'squall wind' : labelText;
      toast(state.weather === 'Squall' ? '☂ A squall rolls in — fast sailing, rough seas!'
        : state.weather === 'Breeze' ? '≋ A fair breeze fills the sails.' : '☀ The sky clears over the isles.', 3);
    }
  }
  for (const tree of state.trees) if (tree.chopped > 0) tree.chopped -= dt;
  state.hurtCooldown = Math.max(0, state.hurtCooldown - dt);

  // People stroll their posts; Rurik ferries nobody, punctually.
  for (const npc of state.npcs) {
    if (npc.sailRoute) {
      if (!state.shot) npc.routeT = (npc.routeT + dt * 0.012) % 1;
      const [a, b] = npc.sailRoute;
      const t = npc.routeT < 0.5 ? npc.routeT * 2 : 2 - npc.routeT * 2;
      npc.x = a[0] + (b[0] - a[0]) * t;
      npc.y = a[1] + (b[1] - a[1]) * t + Math.sin(state.time * 1.6) * 6;
      continue;
    }
    if (npc.wander && !state.shot) {
      const a = state.time * 0.14 + npc.homeX;
      const nx = npc.homeX + Math.cos(a) * npc.wander;
      const ny = npc.homeY + Math.sin(a * 1.3) * npc.wander * 0.55;
      npc.face = nx > npc.x ? 1 : -1;
      npc.walk += dt * 7;
      if (walkable(nx, ny)) { npc.x = nx; npc.y = ny; }
    }
  }

  // Crabs: territorial, faster than they look, easily dashed past.
  const p = state.player;
  for (const crab of state.crabs) {
    if (state.shot) continue;
    const d = dist(crab.x, crab.y, p.x, p.y);
    let tx, ty, speed;
    if (state.mode === 'foot' && d < 250) { tx = p.x; ty = p.y; speed = 118; }
    else {
      tx = crab.homeX + Math.cos(state.time * 0.5 + crab.phase) * 90;
      ty = crab.homeY + Math.sin(state.time * 0.7 + crab.phase) * 55;
      speed = 46;
    }
    const dd = Math.max(1, dist(crab.x, crab.y, tx, ty));
    const nx = crab.x + ((tx - crab.x) / dd) * speed * dt;
    const ny = crab.y + ((ty - crab.y) / dd) * speed * dt;
    if (walkable(nx, ny)) { crab.x = nx; crab.y = ny; }
    if (state.mode === 'foot' && d < 50 && state.hurtCooldown <= 0 && state.screen === 'play') {
      state.hurtCooldown = 1.1;
      state.hp--;
      sfx.hurt();
      const push = 90;
      const px = p.x + ((p.x - crab.x) / Math.max(1, d)) * push;
      const py = p.y + ((p.y - crab.y) / Math.max(1, d)) * push;
      if (walkable(px, py)) { p.x = px; p.y = py; }
      if (state.hp <= 0) {
        state.hp = state.maxHp;
        state.mode = 'foot';
        p.x = 720; p.y = 1740;
        toast('🦀 The crabs win this round. You wake at Brineport Harbor, chart intact.', 4.5);
      } else {
        toast(`🦀 Pinched! ${state.hp} hearts left — dash (Space) or rest at a dock.`, 2.6);
      }
    }
  }

  // Discovering a landmark is the cartographer's bread and butter.
  if (state.screen === 'play') {
    for (const l of LANDMARKS) {
      if (!state.discovered.has(l.id) && dist(p.x, p.y, l.x, l.y) < 260) {
        state.discovered.add(l.id);
        if (!state.shot) {
          toast(`✦ Charted: ${l.name} (+10 XP)`, 2.8);
          gainXp(10);
        }
      }
    }
  }
}

function update(dt) {
  state.time += dt;
  if (input.take('KeyN')) {
    setSoundEnabled(!soundEnabled());
    toast(soundEnabled() ? '♪ Sound on' : '♪ Sound off', 1.6);
  }
  if (state.screen === 'start') {
    if (input.take('Enter') || input.take('Space')) startVoyage();
    updateWorld(dt);
    return;
  }
  if (input.take('KeyM')) { state.showMap = !state.showMap; state.showHelp = false; }
  if (input.take('KeyH')) { state.showHelp = !state.showHelp; state.showMap = false; }
  if (input.take('KeyP')) state.paused = !state.paused;
  if (input.take('Escape')) {
    if (state.showMap || state.showHelp) { state.showMap = false; state.showHelp = false; }
    else if (state.screen === 'won') { state.screen = 'play'; }
    else state.paused = !state.paused;
  }
  if (state.screen === 'won' && input.take('KeyR')) { restart(); return; }
  if (state.paused || state.showMap || state.showHelp) return;

  if (state.screen === 'play') state.elapsed += dt;
  if (input.take('KeyE')) interact();
  if (!state.dialogue && state.screen === 'play' && !state.shot) {
    if (state.mode === 'foot') moveFoot(dt); else moveBoat(dt);
    collectPickups();
  }
  updateWorld(dt);
  state.objective = currentObjective();
  state.prompt = computePrompt();

  // Camera glides after Wren, leaning toward the horizon under sail.
  const cam = state.camera;
  const lookX = state.mode === 'boat' ? state.boat.vx * 0.55 : state.player.vx * 0.22;
  const lookY = state.mode === 'boat' ? state.boat.vy * 0.55 : state.player.vy * 0.22;
  const tx = state.player.x + lookX, ty = state.player.y + lookY;
  const k = 1 - Math.exp(-dt * 3.2);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  const halfW = viewW / 2 / cam.zoom, halfH = viewH / 2 / cam.zoom;
  cam.x = WORLD.w <= halfW * 2 ? WORLD.w / 2 : clamp(cam.x, halfW - 260, WORLD.w - halfW + 260);
  cam.y = WORLD.h <= halfH * 2 ? WORLD.h / 2 : clamp(cam.y, halfH - 220, WORLD.h - halfH + 220);
}

// --------------------------------------------------------------- render
function drawWorld() {
  const cam = state.camera;
  const view = {
    x: cam.x - viewW / 2 / cam.zoom,
    y: cam.y - viewH / 2 / cam.zoom,
    w: viewW / cam.zoom,
    h: viewH / cam.zoom,
  };
  setWorldZoom(cam.zoom);
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawSea(ctx, view, state.time, state.weather);
  for (const isle of ISLANDS) drawIsland(ctx, isle, state.time);
  drawPaths(ctx);
  for (const f of state.flowers) {
    if (f.x < view.x - 30 || f.x > view.x + view.w + 30 || f.y < view.y - 30 || f.y > view.y + view.h + 30) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, Math.PI * 2); ctx.fill();
  }
  for (const r of state.rocks) {
    ctx.fillStyle = '#93a5b1';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.s, r.s * 0.68, r.a, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(r.x - r.s * 0.25, r.y - r.s * 0.25, r.s * 0.45, r.s * 0.28, r.a, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const dock of DOCKS) drawDock(ctx, dock);

  // Plotted route on the ground itself: you → waypoint → objective.
  if (state.screen !== 'start' && state.objective) {
    ctx.save();
    ctx.strokeStyle = 'rgba(217,79,61,0.85)';
    ctx.lineWidth = 6;
    ctx.setLineDash([20, 16]);
    ctx.lineDashOffset = -state.time * 40;
    ctx.beginPath();
    ctx.moveTo(state.player.x, state.player.y);
    if (state.waypoint) ctx.lineTo(state.waypoint.x, state.waypoint.y);
    ctx.lineTo(state.objective.x, state.objective.y);
    ctx.stroke();
    ctx.restore();
    if (state.waypoint) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#147d8a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(state.waypoint.x, state.waypoint.y, 20, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      label(ctx, 'Waypoint', state.waypoint.x, state.waypoint.y - 48, 25, '#bfeaf7');
    }
  }

  // Pickups glint above the grass and sand.
  for (const s of state.shards) if (!s.taken) drawPickup(ctx, 'shard', s.x, s.y, state.time);
  for (const s of state.herbs) if (!s.taken) drawPickup(ctx, 'herb', s.x, s.y, state.time);
  for (const s of state.oil) if (!s.taken) drawPickup(ctx, 'oil', s.x, s.y, state.time);
  for (const s of state.shells) if (!s.taken) drawPickup(ctx, 'shell', s.x, s.y, state.time);

  // Everything tall, sorted by foot-line so nearer things overlap farther.
  const lit = daylight(state.hour) < 0.45;
  const actors = [];
  for (const h of HOUSES) actors.push({ y: h.y + h.h / 2, draw: () => drawHouse(ctx, h, lit) });
  for (const l of LANDMARKS) {
    if (['village', 'harbor', 'grove'].includes(l.kind)) continue;
    actors.push({ y: l.y + 40, draw: () => drawLandmark(ctx, l, state) });
  }
  for (const t of state.trees) {
    if (t.x < view.x - 160 || t.x > view.x + view.w + 160 || t.y < view.y - 220 || t.y > view.y + view.h + 80) continue;
    actors.push({ y: t.y, draw: () => drawTree(ctx, t, state.time) });
  }
  for (const crab of state.crabs) actors.push({ y: crab.y, draw: () => drawCrab(ctx, crab, state.time) });
  for (const npc of state.npcs) {
    if (npc.sailRoute) {
      actors.push({
        y: npc.y, draw: () => {
          ctx.save();
          ctx.translate(npc.x, npc.y);
          ctx.scale(0.72, 0.72);
          ctx.translate(-npc.x, -npc.y);
          drawBoat(ctx, { x: npc.x, y: npc.y, vx: 60, vy: 0, speed: 60 }, state.time, false);
          ctx.restore();
          label(ctx, 'Rurik\'s Ferry', npc.x, npc.y - 150, 24, '#ffffff');
        },
      });
    } else {
      actors.push({
        y: npc.y, draw: () => {
          drawPerson(ctx, npc, { cloak: npc.cloak, hair: npc.hair, walk: npc.walk, face: npc.face });
          const isTarget = state.objective && dist(npc.x, npc.y, state.objective.x, state.objective.y) < 40;
          label(ctx, npc.name, npc.x, npc.y - 138, 24, isTarget ? '#ffe9a8' : '#ffffff');
        },
      });
    }
  }
  actors.push({
    y: state.boat.y + 30,
    draw: () => drawBoat(ctx, state.boat, state.time, state.mode === 'boat'),
  });
  if (state.mode === 'foot') {
    actors.push({
      y: state.player.y,
      draw: () => {
        if (state.hurtCooldown > 0.55) ctx.globalAlpha = 0.55;
        drawPerson(ctx, state.player, {
          hero: true, cloak: '#147d8a', hair: '#3a2410',
          walk: state.player.walk, face: state.player.face, scale: 1.08,
        });
        ctx.globalAlpha = 1;
        label(ctx, 'Wren · Cartographer', state.player.x, state.player.y - 150, 25, '#ffe9a8');
      },
    });
  } else {
    actors.push({
      y: state.boat.y + 90,
      draw: () => label(ctx, 'Wren · aboard the skiff', state.boat.x, state.boat.y - 232, 25, '#ffe9a8'),
    });
  }
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();

  if (state.objective && state.screen !== 'start') {
    drawObjectiveMarker(ctx, state.objective.x, state.objective.y, state.time, state.objective.label);
  }
  if (cam.zoom < 0.55 || state.screen === 'start') {
    const size = Math.round(clamp(21 / cam.zoom, 34, 66));
    for (const isle of ISLANDS) label(ctx, isle.name, isle.x, isle.y - isle.ry * 0.62, size, '#ffffff');
  }
  drawCloudsAndBirds(ctx, view, state.time, state.weather);
  ctx.restore();
}

// Edge arrow when the objective is beyond the horizon of the screen.
function drawObjectiveArrow() {
  if (!state.objective || state.screen !== 'play' || state.showMap) return;
  const cam = state.camera;
  const sx = viewW / 2 + (state.objective.x - cam.x) * cam.zoom;
  const sy = viewH / 2 + (state.objective.y - cam.y) * cam.zoom;
  if (sx > 70 && sx < viewW - 70 && sy > 170 && sy < viewH - 90) return;
  const cx = clamp(sx, 84, viewW - 84);
  const cy = clamp(sy, 222, viewH - 110);
  const angle = Math.atan2(sy - viewH / 2, sx - viewW / 2);
  const metres = Math.round(dist(state.player.x, state.player.y, state.objective.x, state.objective.y) / 10);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(217,79,61,0.95)';
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-12, -15); ctx.lineTo(-5, 0); ctx.lineTo(-12, 15);
  ctx.closePath(); ctx.fill();
  ctx.rotate(-angle);
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${metres}m`, 0, 62);
  ctx.restore();
}

function render() {
  ctx.fillStyle = '#0d5580';
  ctx.fillRect(0, 0, viewW, viewH);
  drawWorld();
  drawAtmosphere(ctx, viewW, viewH, state);
  if (state.screen === 'start') {
    drawStartScreen(ctx, state, viewW, viewH);
    return;
  }
  drawQuestCard(ctx, state);
  drawClockCompass(ctx, state, viewW);
  drawMinimap(ctx, state, viewW);
  if (!state.dialogue) {
    drawResources(ctx, state, viewH);
    drawModeBadge(ctx, state, viewW, viewH);
    drawPrompt(ctx, state, viewW, viewH);
  }
  drawToast(ctx, state, viewW);
  drawObjectiveArrow();
  drawDialogue(ctx, state, viewW, viewH);
  if (state.showMap) drawFullMap(ctx, state, viewW, viewH);
  if (state.showHelp) drawHelp(ctx, state, viewW, viewH);
  if (state.paused) drawPause(ctx, viewW, viewH);
  if (state.screen === 'won') drawVictory(ctx, state, viewW, viewH);
}

// ---------------------------------------------------------- shot setups
// Deterministic scenes for the entry screenshots: real renders of this
// same code, posed at the voyage's four beats.
function applyShot(name) {
  state.shot = true;
  state.time = 12;
  for (const l of LANDMARKS) state.discovered.add(l.id);
  if (name === 'cover') {
    state.screen = 'start';
    state.hour = 10.1;
    state.player.x = 660; state.player.y = 1885;
    state.boat.x = 790; state.boat.y = 2035;
    state.camera.x = WORLD.w / 2 + 260;
    state.camera.y = WORLD.h / 2;
    state.camera.zoom = Math.min(viewW / (WORLD.w * 0.94), viewH / (WORLD.h * 0.98));
    return;
  }
  state.screen = 'play';
  if (name === 'walk') {
    state.quest = 1;
    state.hour = 10.6;
    state.bag.shards = 2;
    state.shards[0].taken = true;
    state.shards[1].taken = true;
    state.player.x = 690; state.player.y = 1560;
    state.player.face = 1;
    state.player.heading = 0;
    state.boat.x = 720; state.boat.y = 2020;
    state.camera.x = 720; state.camera.y = 1500; state.camera.zoom = 1.0;
    const mara = state.npcs.find(n => n.id === 'mara');
    mara.x = 806; mara.y = 1622;
    say(mara, ['Two shards already? The third glints east of the village, past the palms. Then the sea is yours, Wren.']);
    state.objective = currentObjective();
  } else if (name === 'sail') {
    state.quest = 2;
    state.hour = 15.2;
    state.weather = 'Breeze';
    state.windLabel = 'SW breeze';
    state.bag.shards = 3;
    state.mode = 'boat';
    state.boat.x = 1180; state.boat.y = 1080;
    state.boat.vx = 230; state.boat.vy = -120; state.boat.speed = 260;
    state.boat.heading = Math.atan2(-120, 230);
    state.player.x = state.boat.x; state.player.y = state.boat.y;
    state.waypoint = { x: 1720, y: 1060 };
    state.camera.x = 1240; state.camera.y = 1020; state.camera.zoom = 0.8;
    state.objective = currentObjective();
    toast('⛵ Sailing north-east — Gullcap and the Temple ahead!', 30);
  } else if (name === 'night') {
    state.quest = 6;
    state.hour = 18.4;
    state.bag = { shards: 7, timber: 1, oil: 0, herbs: 0, coins: 47 };
    state.level = 4; state.xp = 340;
    state.litBeacons = [true, true, true];
    state.player.x = 2846; state.player.y = 742;
    state.player.face = 1;
    state.player.heading = -0.5;
    state.boat.x = 2820; state.boat.y = 1185;
    state.camera.x = 2896; state.camera.y = 700; state.camera.zoom = 0.62;
    state.objective = null;
  }
  state.prompt = computePrompt();
}

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) applyShot(shotName);
else {
  state.camera.zoom = Math.min(viewW / (WORLD.w * 0.94), viewH / (WORLD.h * 0.98));
  state.camera.x = WORLD.w / 2 + 260;
}

// ----------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
