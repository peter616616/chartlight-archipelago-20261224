// The chart-table layer: quest card, compass clock, minimap with the
// plotted route, resource chips, dialogue, the full parchment map, and
// the start / help / pause / victory screens. Big type on purpose — the
// whole game must read at thumbnail size.

import { WORLD, ISLANDS, LANDMARKS, DOCKS, QUESTS, coastRadius } from './world.js';
import { roundRect, clamp, daylight, drawBoat } from './render.js';

const INK = '#12303f';
const PAPER = 'rgba(255,246,221,0.96)';
const TEAL = '#147d8a';
const GOLD = '#e9a13b';
const RED = '#d94f3d';

export function panel(ctx, x, y, w, h, fill = PAPER) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,34,50,0.35)';
  roundRect(ctx, x + 4, y + 6, w, h, 18); ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(122,84,40,0.65)';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = INK, weight = 700, align = 'left') {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function wrap(ctx, str, x, y, maxW, size, color = INK, weight = 600, lh = 1.28) {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, weight);
      line = word; yy += size * lh;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color, weight);
  ctx.restore();
  return yy + size * lh;
}

export function clockLabel(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour % 1) * 60);
  const suffix = h < 12 ? 'AM' : 'PM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, '0')} ${suffix}`;
}

const WEATHER_ICON = { Clear: '☀', Breeze: '≋', Squall: '☂' };

export function drawQuestCard(ctx, state) {
  const q = QUESTS[state.quest];
  panel(ctx, 18, 18, 404, q ? 150 : 96);
  if (!q) {
    text(ctx, '✦ THE CHART IS COMPLETE', 40, 52, 27, TEAL, 900);
    text(ctx, 'Sail free — M opens your chart.', 40, 92, 21, INK, 600);
    return;
  }
  text(ctx, `QUEST ${state.quest + 1} OF 6`, 40, 46, 20, RED, 900);
  text(ctx, q.title, 40, 79, 27, INK, 900);
  wrap(ctx, q.text, 40, 110, 362, 20, '#33566b', 600, 1.22);
  if (q.need) {
    const have = Math.min(state.bag[q.need.item], q.need.count);
    for (let i = 0; i < q.need.count; i++) {
      ctx.fillStyle = i < have ? GOLD : 'rgba(18,48,63,0.18)';
      ctx.beginPath(); ctx.arc(330 + i * 30, 46, 11, 0, Math.PI * 2); ctx.fill();
      if (i < have) text(ctx, '✓', 330 + i * 30, 47, 15, '#ffffff', 900, 'center');
    }
  }
}

export function drawClockCompass(ctx, state, w) {
  const cx = w / 2;
  panel(ctx, cx - 196, 18, 392, 64);
  const sun = daylight(state.hour) > 0.35;
  text(ctx, sun ? '☀' : '☾', cx - 162, 51, 34, sun ? GOLD : '#5b7fa6', 900, 'center');
  text(ctx, clockLabel(state.hour), cx - 102, 51, 29, INK, 900, 'center');
  text(ctx, `${WEATHER_ICON[state.weather]} ${state.weather}`, cx + 26, 51, 25, TEAL, 800, 'center');
  text(ctx, `Day ${state.day}`, cx + 140, 51, 25, INK, 800, 'center');
  // Compass ribbon: N is always up the chart, the needle is your heading.
  const heading = state.mode === 'boat' ? state.boat.heading : state.player.heading;
  ctx.save();
  ctx.translate(cx, 112);
  ctx.fillStyle = 'rgba(10,38,54,0.72)';
  roundRect(ctx, -150, -20, 300, 40, 20); ctx.fill();
  for (const [labelText, ang] of [['N', -Math.PI / 2], ['E', 0], ['S', Math.PI / 2], ['W', Math.PI]]) {
    let d = ang - heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) < 1.25) {
      text(ctx, labelText, d * 105, 1, labelText === 'N' ? 26 : 21, labelText === 'N' ? '#ffd166' : '#ffffff', 900, 'center');
    }
  }
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-9, -14); ctx.lineTo(9, -14); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// The minimap: every island, landmark, the plotted route and you.
export function drawMinimap(ctx, state, w) {
  const mw = 330, mh = 222, x = w - mw - 18, y = 18;
  panel(ctx, x - 8, y - 8, mw + 16, mh + 52, 'rgba(13,62,92,0.94)');
  text(ctx, 'CHART OF THE ARCHIPELAGO', x + mw / 2, y + mh + 24, 19, '#ffe9a8', 900, 'center');
  drawChart(ctx, state, x, y, mw, mh, false);
  text(ctx, 'M — full map', x + mw - 4, y + 16, 17, '#ffffff', 800, 'right');
}

export function drawChart(ctx, state, x, y, w, h, detailed) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  const px = (wx) => x + wx * sx, py = (wy) => y + wy * sy;
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.clip();
  const sea = ctx.createLinearGradient(x, y, x, y + h);
  sea.addColorStop(0, detailed ? '#f3e3ba' : '#1b7fa8');
  sea.addColorStop(1, detailed ? '#ecd9a8' : '#0d5580');
  ctx.fillStyle = sea;
  ctx.fillRect(x, y, w, h);
  if (detailed) {
    ctx.strokeStyle = 'rgba(150,110,60,0.25)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 9; i++) {
      ctx.beginPath(); ctx.moveTo(x + (w / 9) * i, y); ctx.lineTo(x + (w / 9) * i, y + h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + (h / 6) * i); ctx.lineTo(x + w, y + (h / 6) * i); ctx.stroke();
    }
  }
  for (const isle of ISLANDS) {
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = coastRadius(isle, a);
      const ix = px(isle.x + Math.cos(a) * isle.rx * r);
      const iy = py(isle.y + Math.sin(a) * isle.ry * r);
      if (i === 0) ctx.moveTo(ix, iy); else ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fillStyle = detailed ? '#a8c686' : isle.grass;
    ctx.fill();
    ctx.strokeStyle = detailed ? '#7a5a28' : '#f2d492';
    ctx.lineWidth = detailed ? 2.5 : 3;
    ctx.stroke();
    if (detailed) {
      text(ctx, isle.name, px(isle.x), py(isle.y + isle.ry * 0.72), 21, '#5a4318', 900, 'center');
    }
  }
  // Plotted route: you → waypoint → objective, dashed red ink.
  const target = state.objective;
  ctx.strokeStyle = RED;
  ctx.lineWidth = detailed ? 4 : 3.5;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -state.time * 26;
  ctx.beginPath();
  ctx.moveTo(px(state.player.x), py(state.player.y));
  if (state.waypoint) ctx.lineTo(px(state.waypoint.x), py(state.waypoint.y));
  if (target) ctx.lineTo(px(target.x), py(target.y));
  ctx.stroke();
  ctx.setLineDash([]);
  if (state.waypoint) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = TEAL; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px(state.waypoint.x), py(state.waypoint.y), detailed ? 9 : 7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  // Landmark pins.
  for (const l of LANDMARKS) {
    const lit = l.beacon !== undefined && state.litBeacons[l.beacon];
    ctx.fillStyle = l.kind === 'lighthouse' ? (lit ? '#ffd166' : '#d94f3d')
      : l.kind === 'temple' ? '#3f8f7a' : l.kind === 'market' ? '#e9a13b' : '#ffffff';
    ctx.strokeStyle = 'rgba(10,38,54,0.8)';
    ctx.lineWidth = 2;
    const r = detailed ? 9 : 6.5;
    ctx.beginPath(); ctx.arc(px(l.x), py(l.y), r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (detailed) text(ctx, l.name, px(l.x), py(l.y) - 20, 19, INK, 800, 'center');
  }
  for (const d of DOCKS) {
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(px(d.x) - 4, py(d.y) - 4, 8, 8);
  }
  // The skiff, then you on top of everything.
  ctx.fillStyle = '#fff6dd';
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px(state.boat.x), py(state.boat.y) - 11);
  ctx.lineTo(px(state.boat.x) + 8, py(state.boat.y) + 8);
  ctx.lineTo(px(state.boat.x) - 8, py(state.boat.y) + 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  const pulse = 1 + Math.sin(state.time * 4) * 0.18;
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px(state.player.x), py(state.player.y), (detailed ? 12 : 9) * pulse, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  text(ctx, 'YOU', px(state.player.x), py(state.player.y) - (detailed ? 26 : 20), detailed ? 19 : 15, '#ffffff', 900, 'center');
  if (target) {
    text(ctx, '★', px(target.x), py(target.y) - 4, detailed ? 34 : 26, RED, 900, 'center');
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,246,221,0.8)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

export function drawResources(ctx, state, h) {
  const items = [
    ['◆ Shards', state.bag.shards, '#b8862b'],
    ['▬ Timber', state.bag.timber, '#7c4a26'],
    ['● Oil', state.bag.oil, '#d94f3d'],
    ['✿ Herbs', state.bag.herbs, '#2e9e57'],
    ['◉ Coins', state.bag.coins, '#c98a12'],
  ];
  let x = 18;
  const y = h - 58;
  for (const [name, count, color] of items) {
    panel(ctx, x, y, 146, 44);
    text(ctx, name, x + 13, y + 23, 19, color, 900);
    text(ctx, String(count), x + 132, y + 23, 24, INK, 900, 'right');
    x += 154;
  }
  // Hearts, stamina and the cartographer's level.
  panel(ctx, 18, y - 56, 456, 46);
  for (let i = 0; i < state.maxHp; i++) {
    text(ctx, i < state.hp ? '♥' : '♡', 44 + i * 34, y - 32, 30, i < state.hp ? RED : 'rgba(18,48,63,0.3)', 900, 'center');
  }
  ctx.fillStyle = 'rgba(18,48,63,0.15)';
  roundRect(ctx, 196, y - 44, 130, 16, 8); ctx.fill();
  ctx.fillStyle = '#37b364';
  roundRect(ctx, 196, y - 44, 130 * clamp(state.stamina, 0, 1), 16, 8); ctx.fill();
  text(ctx, `Lv ${state.level}`, 428, y - 32, 24, TEAL, 900, 'center');
  const xpFrac = (state.xp % 100) / 100;
  ctx.fillStyle = 'rgba(18,48,63,0.15)';
  roundRect(ctx, 382, y - 18, 78, 8, 4); ctx.fill();
  ctx.fillStyle = GOLD;
  roundRect(ctx, 382, y - 18, 78 * xpFrac, 8, 4); ctx.fill();
}

export function drawModeBadge(ctx, state, w, h) {
  const sailing = state.mode === 'boat';
  panel(ctx, w - 318, h - 58, 300, 44, sailing ? 'rgba(20,125,138,0.95)' : PAPER);
  text(ctx, sailing ? '⛵ SAILING — your skiff' : '🥾 ON FOOT — Wren', w - 168, h - 35, 22, sailing ? '#ffffff' : INK, 900, 'center');
  const speed = Math.round(sailing ? state.boat.speed : state.player.speed);
  panel(ctx, w - 318, h - 112, 300, 44);
  text(ctx, sailing ? `Wind ${state.windLabel} · ${speed} kn` : `Pace ${speed} · Shift to run`, w - 168, h - 89, 20, INK, 800, 'center');
}

export function drawPrompt(ctx, state, w, h) {
  if (state.prompt) {
    const labelText = state.prompt;
    ctx.save();
    ctx.font = '800 25px system-ui, sans-serif';
    const tw = ctx.measureText(labelText).width + 56;
    panel(ctx, w / 2 - tw / 2, h - 132, tw, 54, 'rgba(18,48,63,0.92)');
    text(ctx, labelText, w / 2, h - 104, 25, '#ffe9a8', 800, 'center');
    ctx.restore();
  }
  // Controls live on the start screen and the H help panel; the sailing
  // view stays clean for the horizon.
}

export function drawToast(ctx, state, w) {
  if (!state.toast || state.time > state.toast.until) return;
  ctx.save();
  ctx.font = '900 30px system-ui, sans-serif';
  const tw = ctx.measureText(state.toast.text).width + 64;
  panel(ctx, w / 2 - tw / 2, 150, tw, 60, 'rgba(255,209,102,0.97)');
  text(ctx, state.toast.text, w / 2, 181, 30, '#5a3a00', 900, 'center');
  ctx.restore();
}

export function drawDialogue(ctx, state, w, h) {
  const d = state.dialogue;
  if (!d) return;
  panel(ctx, w / 2 - 430, h - 252, 860, 172);
  ctx.fillStyle = d.color;
  ctx.beginPath(); ctx.arc(w / 2 - 368, h - 188, 34, 0, Math.PI * 2); ctx.fill();
  text(ctx, d.name[0], w / 2 - 368, h - 186, 36, '#ffffff', 900, 'center');
  text(ctx, d.name, w / 2 - 316, h - 216, 29, INK, 900);
  text(ctx, d.role, w / 2 - 316, h - 186, 20, TEAL, 800);
  wrap(ctx, d.line, w / 2 - 316, h - 148, 700, 24, '#263f4f', 600, 1.3);
  text(ctx, 'E / Click — continue', w / 2 + 404, h - 104, 19, '#7a6a4a', 800, 'right');
}

export function drawFullMap(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(8,30,46,0.78)';
  ctx.fillRect(0, 0, w, h);
  const mw = Math.min(w - 120, 1120), mh = mw * (WORLD.h / WORLD.w);
  const x = (w - mw) / 2, y = (h - mh) / 2 - 26;
  panel(ctx, x - 22, y - 70, mw + 44, mh + 138);
  text(ctx, '✦ CHART OF THE CHARTLIGHT ARCHIPELAGO ✦', w / 2, y - 38, 32, INK, 900, 'center');
  drawChart(ctx, state, x, y, mw, mh, true);
  const q = QUESTS[state.quest];
  text(ctx, q ? `Route plotted: ${q.title} — follow the red dashed line to ★` : 'Every beacon lit. The chart is yours.',
    w / 2, y + mh + 34, 23, RED, 900, 'center');
  text(ctx, '★ objective   ● lighthouse   ● temple   ● market   △ your skiff   M / Esc — close chart',
    w / 2, y + mh + 62, 19, '#5a6b78', 700, 'center');
}

export function drawStartScreen(ctx, state, w, h) {
  // A soft shade on the left so the title sits on the living world.
  const g = ctx.createLinearGradient(0, 0, w * 0.72, 0);
  g.addColorStop(0, 'rgba(8,36,54,0.88)');
  g.addColorStop(1, 'rgba(8,36,54,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'AN OPEN-WORLD VOYAGE', 64, 92, 24, '#ffd166', 900);
  text(ctx, 'CHARTLIGHT', 60, 158, 84, '#ffffff', 900);
  text(ctx, 'ARCHIPELAGO', 60, 238, 84, '#7fd1c0', 900);
  wrap(ctx, 'You are Wren, cartographer of the seven isles. Walk the villages, sail your skiff between ports, follow the plotted route, and relight the beacons before the storm season.',
    64, 302, 560, 25, '#eaf6f8', 600, 1.32);
  const chips = ['🥾 Walk 7 islands', '⛵ Sail your skiff', '★ 6-quest voyage', '☀ Day · night · weather'];
  chips.forEach((chip, i) => {
    const cx = 64 + (i % 2) * 272, cy = 432 + Math.floor(i / 2) * 58;
    panel(ctx, cx, cy, 256, 46, 'rgba(255,246,221,0.94)');
    text(ctx, chip, cx + 128, cy + 24, 21, INK, 900, 'center');
  });
  const pulse = 1 + Math.sin(state.time * 3) * 0.02;
  ctx.save();
  ctx.translate(64 + 190, 596);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = RED;
  roundRect(ctx, -190, -36, 380, 72, 36); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  roundRect(ctx, -190, -36, 380, 72, 36); ctx.stroke();
  text(ctx, '▶  BEGIN THE VOYAGE', 0, 2, 31, '#ffffff', 900, 'center');
  ctx.restore();
  text(ctx, 'Enter / Click to start · WASD walk & sail · E talk / board · M chart · H help',
    64, 664, 20, 'rgba(255,255,255,0.9)', 700);
  text(ctx, 'Brineport → Gullcap → Temple of Tides → Sunpalm → Lantern Rock',
    64, 700, 20, '#ffd166', 800);
  // Wren and her skiff in the foreground, ready to cast off.
  ctx.save();
  ctx.translate(w - 252, h - 118);
  ctx.scale(1.25, 1.25);
  ctx.translate(-(w - 252), -(h - 118));
  drawBoat(ctx, { x: w - 252, y: h - 118, vx: 120, vy: 0, speed: 120 }, state.time, true);
  ctx.restore();
}

export function drawHelp(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(8,30,46,0.72)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 400, h / 2 - 300, 800, 600);
  text(ctx, 'HOW TO CHART THE ARCHIPELAGO', w / 2, h / 2 - 248, 34, INK, 900, 'center');
  const rows = [
    ['WASD / Arrows', 'Walk on land; steer and trim sail on water'],
    ['Shift', 'Run (stamina) · catch more wind under sail'],
    ['Space', 'Dash on foot · gust-boost in the skiff'],
    ['E', 'Talk, gather, chop, repair — and board / land the skiff at a dock'],
    ['Mouse click', 'Plot a waypoint; the red route redraws on chart and sea'],
    ['Wheel', 'Zoom the camera from harbour-close to horizon-wide'],
    ['M', 'Open the full parchment chart with every landmark named'],
    ['H / P / Esc', 'Help · pause · close panels'],
    ['N', 'Sound on / off'],
    ['R', 'Restart the voyage (on the victory screen)'],
  ];
  rows.forEach(([key, what], i) => {
    const y = h / 2 - 196 + i * 44;
    panel(ctx, w / 2 - 360, y - 19, 190, 38, 'rgba(20,125,138,0.14)');
    text(ctx, key, w / 2 - 265, y + 1, 20, TEAL, 900, 'center');
    text(ctx, what, w / 2 - 148, y + 1, 21, INK, 600);
  });
  text(ctx, 'Follow ★ and the pillar of light. Crabs pinch — dash past them, or rest at a dock to heal.',
    w / 2, h / 2 + 256, 20, RED, 800, 'center');
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,30,46,0.6)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 260, h / 2 - 110, 520, 220);
  text(ctx, '⚓ PAUSED', w / 2, h / 2 - 44, 48, INK, 900, 'center');
  text(ctx, 'The tide waits for no one — except you.', w / 2, h / 2 + 8, 22, '#33566b', 600, 'center');
  text(ctx, 'P / Esc — resume · H — help', w / 2, h / 2 + 56, 21, TEAL, 800, 'center');
}

export function drawVictory(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(10,26,58,0.55)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 420, h / 2 - 280, 840, 560);
  text(ctx, '✦ THE LANTERN ROCK BURNS BRIGHT ✦', w / 2, h / 2 - 214, 36, INK, 900, 'center');
  wrap(ctx, 'Gullcap, the Temple flame and the great Lantern Rock shine together for the first time in a generation. Every harbour in the archipelago can read your chart — and every sailor will know the name Wren.',
    w / 2 - 360, h / 2 - 158, 720, 24, '#33566b', 600, 1.32);
  const stats = [
    ['Voyage time', `${Math.floor(state.elapsed / 60)}m ${Math.floor(state.elapsed % 60)}s`],
    ['Days at sea', String(state.day)],
    ['Chart shards', `${state.bag.shards} found`],
    ['Shells & coins', `${state.bag.coins} coins`],
    ['Cartographer level', `Lv ${state.level}`],
    ['Beacons lit', '3 of 3'],
  ];
  stats.forEach(([k, v], i) => {
    const cx = w / 2 - 360 + (i % 3) * 248, cy = h / 2 + 6 + Math.floor(i / 3) * 96;
    panel(ctx, cx, cy, 232, 82, 'rgba(20,125,138,0.12)');
    text(ctx, k, cx + 116, cy + 26, 19, TEAL, 800, 'center');
    text(ctx, v, cx + 116, cy + 56, 27, INK, 900, 'center');
  });
  ctx.fillStyle = RED;
  roundRect(ctx, w / 2 - 220, h / 2 + 216, 440, 64, 32); ctx.fill();
  text(ctx, 'R — SAIL THE VOYAGE AGAIN', w / 2, h / 2 + 249, 26, '#ffffff', 900, 'center');
  text(ctx, 'or keep exploring — the archipelago stays open', w / 2, h / 2 + 316 - 24, 20, '#5a6b78', 700, 'center');
}
