// Drawing the archipelago: sea, shores, villages, landmarks, people and
// the skiff. Everything is canvas shapes — no image files, no network —
// painted back to front so the horizon always promises somewhere to go.

import { WORLD, ISLANDS, DOCKS, LANDMARKS, HOUSES, ROUTES, coastRadius } from './world.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// Daylight from the clock: 0 = deep night, 1 = full noon.
export function daylight(hour) {
  const t = Math.sin(((hour - 6) / 12) * Math.PI);
  return clamp(t * 1.25 + 0.12, 0.08, 1);
}

function islandPath(ctx, isle, scale) {
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = coastRadius(isle, a) * scale;
    const x = isle.x + Math.cos(a) * isle.rx * r;
    const y = isle.y + Math.sin(a) * isle.ry * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawSea(ctx, view, time, weather) {
  const g = ctx.createLinearGradient(0, view.y, 0, view.y + view.h);
  g.addColorStop(0, '#1b7fa8');
  g.addColorStop(0.55, '#146b96');
  g.addColorStop(1, '#0d5580');
  ctx.fillStyle = g;
  ctx.fillRect(view.x - 80, view.y - 80, view.w + 160, view.h + 160);
  // Charted shallows: pale rings hugging every coast.
  for (const isle of ISLANDS) {
    ctx.fillStyle = 'rgba(120,220,215,0.20)';
    islandPath(ctx, isle, 1.14); ctx.fill();
    ctx.fillStyle = 'rgba(150,230,220,0.16)';
    islandPath(ctx, isle, 1.07); ctx.fill();
  }
  // Suggested routes, dashed like ink on a chart.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,244,200,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 14]);
  ctx.lineDashOffset = -time * 22;
  for (const route of ROUTES) {
    ctx.beginPath();
    route.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    ctx.stroke();
  }
  ctx.restore();
  // Wavelets on a seeded grid, drifting with the weather.
  ctx.strokeStyle = weather === 'Squall' ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const step = 150;
  const x0 = Math.floor(view.x / step) * step, y0 = Math.floor(view.y / step) * step;
  for (let gx = x0; gx < view.x + view.w + step; gx += step) {
    for (let gy = y0; gy < view.y + view.h + step; gy += step) {
      const jx = ((gx * 31 + gy * 17) % 70) - 35;
      const jy = ((gx * 13 + gy * 41) % 60) - 30;
      const sway = Math.sin(time * 1.4 + gx * 0.01 + gy * 0.013) * 9;
      const x = gx + jx + sway, y = gy + jy;
      ctx.beginPath();
      ctx.arc(x, y, 20, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 34, y + 16, 13, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  }
}

export function drawIsland(ctx, isle, time) {
  // Wet sand, dry sand, grass, then a darker heart of meadow.
  ctx.fillStyle = '#e8c987';
  islandPath(ctx, isle, 1.0); ctx.fill();
  ctx.fillStyle = isle.sand;
  islandPath(ctx, isle, 0.965); ctx.fill();
  ctx.fillStyle = isle.grass;
  islandPath(ctx, isle, 0.905); ctx.fill();
  ctx.fillStyle = isle.deep;
  ctx.save();
  ctx.globalAlpha = 0.5;
  islandPath(ctx, isle, 0.66); ctx.fill();
  ctx.restore();
  // Foam where the sea kisses the shore.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 30]);
  ctx.lineDashOffset = time * 26;
  islandPath(ctx, isle, 1.008); ctx.stroke();
  ctx.restore();
  // Meadow patches and a hill shoulder for readable terrain.
  ctx.fillStyle = 'rgba(255,255,200,0.13)';
  for (let i = 0; i < 6; i++) {
    const a = isle.seed + i * 1.13;
    const x = isle.x + Math.cos(a) * isle.rx * 0.45;
    const y = isle.y + Math.sin(a) * isle.ry * 0.45;
    ctx.beginPath();
    ctx.ellipse(x, y, isle.rx * 0.24, isle.ry * 0.2, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,60,30,0.10)';
  ctx.beginPath();
  ctx.ellipse(isle.x - isle.rx * 0.18, isle.y - isle.ry * 0.2, isle.rx * 0.4, isle.ry * 0.34, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

// Sandy paths linking each dock to its landmarks: the route on foot.
export function drawPaths(ctx) {
  ctx.save();
  ctx.strokeStyle = '#e9cf96';
  ctx.lineCap = 'round';
  for (const dock of DOCKS) {
    const near = LANDMARKS.filter(l => l.isle === dock.isle);
    for (const l of near) {
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.moveTo(dock.x, dock.y);
      const mx = (dock.x + l.x) / 2 + ((dock.x * 7 + l.y) % 90) - 45;
      const my = (dock.y + l.y) / 2;
      ctx.quadraticCurveTo(mx, my, l.x, l.y + 30);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(180,140,80,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([4, 18]);
  for (const dock of DOCKS) {
    for (const l of LANDMARKS.filter(v => v.isle === dock.isle)) {
      ctx.beginPath();
      ctx.moveTo(dock.x, dock.y);
      ctx.lineTo(l.x, l.y + 30);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawDock(ctx, dock) {
  const ex = dock.x + Math.cos(dock.angle) * dock.len;
  const ey = dock.y + Math.sin(dock.angle) * dock.len;
  ctx.save();
  ctx.translate(dock.x, dock.y);
  ctx.rotate(dock.angle);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(0, -26, dock.len, 52);
  ctx.fillStyle = '#a06a3c';
  for (let x = 4; x < dock.len; x += 26) ctx.fillRect(x, -24, 20, 48);
  ctx.fillStyle = '#6e4525';
  for (const px of [14, dock.len - 18]) {
    ctx.beginPath(); ctx.arc(px, -30, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px, 30, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Crates and barrels waiting for a boat.
  drawCrate(ctx, dock.x + 52, dock.y - 44);
  drawCrate(ctx, dock.x + 88, dock.y - 30);
  drawBarrel(ctx, dock.x - 56, dock.y - 38, '#b84a32');
  drawBarrel(ctx, ex, ey, '#356b78');
  label(ctx, dock.label, dock.x, dock.y - 78, 25, '#ffffff');
}

export function drawCrate(ctx, x, y) {
  ctx.fillStyle = '#b07a45';
  ctx.fillRect(x - 20, y - 18, 40, 36);
  ctx.strokeStyle = '#7c5228';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 20, y - 18, 40, 36);
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 18); ctx.lineTo(x + 20, y + 18);
  ctx.moveTo(x + 20, y - 18); ctx.lineTo(x - 20, y + 18);
  ctx.stroke();
}

export function drawBarrel(ctx, x, y, band) {
  ctx.fillStyle = '#9a683c';
  ctx.beginPath(); ctx.ellipse(x, y, 17, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = band;
  ctx.fillRect(x - 17, y - 6, 34, 7);
  ctx.fillStyle = '#c08b52';
  ctx.beginPath(); ctx.ellipse(x, y - 17, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawHouse(ctx, h, lit) {
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(6, h.h / 2 + 10, h.w * 0.62, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = h.wall;
  ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(-h.w / 2 - 13, -h.h / 2 + 4);
  ctx.lineTo(0, -h.h / 2 - 40);
  ctx.lineTo(h.w / 2 + 13, -h.h / 2 + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.moveTo(0, -h.h / 2 - 40);
  ctx.lineTo(h.w / 2 + 13, -h.h / 2 + 4);
  ctx.lineTo(0, -h.h / 2 + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7c4a26';
  ctx.fillRect(-11, h.h / 2 - 34, 22, 34);
  ctx.fillStyle = lit ? '#ffd166' : '#9fd4e8';
  ctx.fillRect(-h.w / 2 + 12, -8, 18, 18);
  ctx.fillRect(h.w / 2 - 30, -8, 18, 18);
  ctx.strokeStyle = '#7c4a26'; ctx.lineWidth = 3;
  ctx.strokeRect(-h.w / 2 + 12, -8, 18, 18);
  ctx.strokeRect(h.w / 2 - 30, -8, 18, 18);
  ctx.restore();
}

export function drawTree(ctx, t, time) {
  if (t.chopped > 0) {
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.ellipse(t.x, t.y, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8a165';
    ctx.beginPath(); ctx.ellipse(t.x, t.y - 3, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const sway = Math.sin(time * 1.3 + t.x * 0.02) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath(); ctx.ellipse(t.x + 8, t.y + 8, 34 * t.s, 12 * t.s, 0, 0, Math.PI * 2); ctx.fill();
  if (t.kind === 'palm') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 9 * t.s; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.quadraticCurveTo(t.x + 14 * t.s, t.y - 46 * t.s, t.x + 30 * t.s + sway, t.y - 84 * t.s);
    ctx.stroke();
    ctx.strokeStyle = '#2f9e57'; ctx.lineWidth = 8 * t.s;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + t.hue;
      ctx.beginPath();
      ctx.moveTo(t.x + 30 * t.s + sway, t.y - 84 * t.s);
      ctx.quadraticCurveTo(
        t.x + 30 * t.s + Math.cos(a) * 44 * t.s, t.y - 84 * t.s + Math.sin(a) * 20 * t.s - 16,
        t.x + 30 * t.s + Math.cos(a) * 68 * t.s, t.y - 84 * t.s + Math.sin(a) * 34 * t.s + 20);
      ctx.stroke();
    }
    ctx.fillStyle = '#7c4a26';
    ctx.beginPath(); ctx.arc(t.x + 24 * t.s, t.y - 76 * t.s, 8 * t.s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(t.x + 38 * t.s, t.y - 74 * t.s, 8 * t.s, 0, Math.PI * 2); ctx.fill();
    return;
  }
  ctx.fillStyle = '#7c4a26';
  ctx.fillRect(t.x - 6 * t.s, t.y - 30 * t.s, 12 * t.s, 34 * t.s);
  if (t.kind === 'pine') {
    const greens = ['#1f7a4d', '#27945c', '#31ad6b'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      const w = (56 - i * 13) * t.s, top = t.y - (52 + i * 34) * t.s;
      ctx.beginPath();
      ctx.moveTo(t.x - w / 2 + sway * i * 0.4, top + 52 * t.s);
      ctx.lineTo(t.x + sway * i * 0.4, top);
      ctx.lineTo(t.x + w / 2 + sway * i * 0.4, top + 52 * t.s);
      ctx.closePath(); ctx.fill();
    }
    return;
  }
  const blobs = [[0, -72, 40], [-32, -48, 30], [32, -50, 31], [0, -40, 34]];
  const greens = ['#2e9e57', '#37b364', '#45c472', '#2e9e57'];
  blobs.forEach(([dx, dy, r], i) => {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.arc(t.x + dx * t.s + sway, t.y + dy * t.s, r * t.s, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,120,120,0.9)';
  for (let i = 0; i < 4; i++) {
    const a = t.hue * 9 + i * 1.7;
    ctx.beginPath();
    ctx.arc(t.x + Math.cos(a) * 30 * t.s + sway, t.y - 58 * t.s + Math.sin(a) * 22 * t.s, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawLighthouse(ctx, x, y, lit, time, big) {
  const H = big ? 210 : 170, W = big ? 58 : 46;
  if (lit) {
    const a = time * 0.45;
    for (const off of [0, Math.PI]) {
      const g = ctx.createLinearGradient(x, y - H, x + Math.cos(a + off) * 620, y - H + Math.sin(a + off) * 180);
      g.addColorStop(0, 'rgba(255,226,130,0.5)');
      g.addColorStop(1, 'rgba(255,226,130,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, y - H);
      ctx.lineTo(x + Math.cos(a + off - 0.09) * 620, y - H + Math.sin(a + off - 0.09) * 620);
      ctx.lineTo(x + Math.cos(a + off + 0.09) * 620, y - H + Math.sin(a + off + 0.09) * 620);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + 10, y + 12, W, 16, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const w0 = W - i * 5, w1 = W - (i + 1) * 5;
    const y0 = y - (H - 34) * (i / 5), y1 = y - (H - 34) * ((i + 1) / 5);
    ctx.fillStyle = i % 2 ? '#f7f3e8' : '#d94f3d';
    ctx.beginPath();
    ctx.moveTo(x - w0 / 2, y0); ctx.lineTo(x + w0 / 2, y0);
    ctx.lineTo(x + w1 / 2, y1); ctx.lineTo(x - w1 / 2, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#31424e';
  ctx.fillRect(x - W / 2, y - H + 18, W, 16);
  ctx.fillStyle = lit ? '#ffe28a' : '#9fd4e8';
  ctx.fillRect(x - 17, y - H - 16, 34, 34);
  ctx.strokeStyle = '#31424e'; ctx.lineWidth = 4;
  ctx.strokeRect(x - 17, y - H - 16, 34, 34);
  ctx.fillStyle = '#31424e';
  ctx.beginPath();
  ctx.moveTo(x - 28, y - H - 16); ctx.lineTo(x, y - H - 52); ctx.lineTo(x + 28, y - H - 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(x - 11, y - 36, 22, 36);
  if (lit) {
    const glow = ctx.createRadialGradient(x, y - H, 4, x, y - H, 90);
    glow.addColorStop(0, 'rgba(255,230,150,0.85)');
    glow.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - H, 90, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawTemple(ctx, x, y, lit) {
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(x, y + 66, 150, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(x - 130, y + 30, 260, 34);
  ctx.fillRect(x - 104, y + 2, 208, 30);
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = '#f7efda';
    ctx.fillRect(x + i * 36 - 11, y - 92, 22, 96);
    ctx.fillStyle = '#cbbd97';
    ctx.fillRect(x + i * 36 - 14, y - 100, 28, 10);
    ctx.fillRect(x + i * 36 - 14, y - 6, 28, 10);
  }
  ctx.fillStyle = '#3f8f7a';
  ctx.beginPath();
  ctx.moveTo(x - 148, y - 100); ctx.lineTo(x, y - 168); ctx.lineTo(x + 148, y - 100);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e6e5e';
  ctx.beginPath();
  ctx.moveTo(x, y - 168); ctx.lineTo(x + 148, y - 100); ctx.lineTo(x, y - 100);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? '#ffd166' : '#7fd1c0';
  ctx.beginPath(); ctx.arc(x, y - 128, 17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f7efda'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y - 128, 24, 0, Math.PI * 2); ctx.stroke();
}

export function drawShrine(ctx, x, y, lit, time) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const sx = x + Math.cos(a) * 92, sy = y + Math.sin(a) * 58;
    ctx.fillStyle = i % 2 ? '#8d99ae' : '#a7b4c4';
    ctx.beginPath();
    ctx.moveTo(sx - 18, sy + 26); ctx.lineTo(sx - 10, sy - 52 - (i % 3) * 14);
    ctx.lineTo(sx + 14, sy - 44 - (i % 3) * 14); ctx.lineTo(sx + 19, sy + 26);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#6b7a8d';
  ctx.beginPath(); ctx.ellipse(x, y + 18, 46, 18, 0, 0, Math.PI * 2); ctx.fill();
  const flame = 16 + Math.sin(time * 7) * 4;
  ctx.fillStyle = lit ? '#ffb347' : '#9fd4e8';
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 14);
  ctx.quadraticCurveTo(x, y - flame * 2.4, x + 15, y + 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? '#ffe28a' : '#dff4fb';
  ctx.beginPath();
  ctx.moveTo(x - 7, y + 14);
  ctx.quadraticCurveTo(x, y - flame * 1.3, x + 7, y + 14);
  ctx.closePath(); ctx.fill();
}

export function drawTower(ctx, x, y, lit) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + 8, y + 12, 58, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9c9a8';
  ctx.beginPath();
  ctx.moveTo(x - 40, y); ctx.lineTo(x - 30, y - 180); ctx.lineTo(x + 30, y - 180); ctx.lineTo(x + 40, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c4b08a';
  for (let i = 0; i < 5; i++) ctx.fillRect(x - 38 + i * 2, y - 36 - i * 36, 76 - i * 4, 5);
  ctx.fillStyle = '#6b5b95';
  ctx.beginPath();
  ctx.moveTo(x - 52, y - 178); ctx.lineTo(x, y - 248); ctx.lineTo(x + 52, y - 178);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? '#ffd166' : '#9fd4e8';
  ctx.fillRect(x - 13, y - 160, 26, 34);
  ctx.fillRect(x - 10, y - 96, 20, 28);
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 4;
  ctx.strokeRect(x - 13, y - 160, 26, 34);
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(x - 12, y - 40, 24, 40);
  // A brass telescope and a chart pinned to dry.
  ctx.strokeStyle = '#b8862b'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 34, y - 196); ctx.lineTo(x + 86, y - 224); ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  ctx.fillRect(x + 48, y - 66, 54, 42);
  ctx.strokeStyle = '#b84a32'; ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(x + 54, y - 32); ctx.quadraticCurveTo(x + 74, y - 58, x + 96, y - 40); ctx.stroke();
  ctx.setLineDash([]);
}

export function drawMarket(ctx, x, y, time) {
  const stalls = [[-110, 10, '#d94f3d'], [0, -16, '#e9b44c'], [110, 10, '#2e9e8f']];
  for (const [dx, dy, color] of stalls) {
    const sx = x + dx, sy = y + dy;
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 46, 62, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(sx - 52, sy + 8, 104, 36);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#fff6dd' : color;
      ctx.beginPath();
      ctx.moveTo(sx - 62 + i * 21, sy + 10);
      ctx.lineTo(sx - 52 + i * 21, sy - 38);
      ctx.lineTo(sx - 31 + i * 21, sy - 38);
      ctx.lineTo(sx - 41 + i * 21, sy + 10);
      ctx.closePath(); ctx.fill();
    }
    const goods = ['#ff8c42', '#ffd166', '#7bc950', '#e4572e'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = goods[i % 4];
      ctx.beginPath();
      ctx.arc(sx - 40 + i * 12, sy + 2 + Math.sin(time * 2 + i) * 1.5, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawFalls(ctx, x, y, time) {
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath();
  ctx.moveTo(x - 90, y + 90); ctx.lineTo(x - 60, y - 90); ctx.lineTo(x + 66, y - 90); ctx.lineTo(x + 96, y + 90);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a7b4c4';
  ctx.beginPath();
  ctx.moveTo(x - 60, y - 90); ctx.lineTo(x + 66, y - 90); ctx.lineTo(x + 30, y + 90); ctx.lineTo(x - 30, y + 90);
  ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(x, y - 90, x, y + 96);
  g.addColorStop(0, '#bfeaf7'); g.addColorStop(1, '#4fb3d9');
  ctx.fillStyle = g;
  ctx.fillRect(x - 26, y - 92, 52, 188);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const yy = y - 80 + ((time * 130 + i * 48) % 170);
    ctx.beginPath(); ctx.moveTo(x - 18 + i * 11, yy); ctx.lineTo(x - 18 + i * 11, yy + 26); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(190,240,250,0.75)';
  ctx.beginPath(); ctx.ellipse(x, y + 104, 78, 20, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawLandmark(ctx, l, state) {
  const lit = state.litBeacons[l.beacon] || daylight(state.hour) < 0.45;
  if (l.kind === 'lighthouse') drawLighthouse(ctx, l.x, l.y, state.litBeacons[l.beacon], state.time, l.id === 'lantern-light');
  else if (l.kind === 'temple') drawTemple(ctx, l.x, l.y, lit);
  else if (l.kind === 'shrine') drawShrine(ctx, l.x, l.y, state.litBeacons[2], state.time);
  else if (l.kind === 'tower') drawTower(ctx, l.x, l.y, lit);
  else if (l.kind === 'market') drawMarket(ctx, l.x, l.y, state.time);
  else if (l.kind === 'falls') drawFalls(ctx, l.x, l.y, state.time);
  if (!['village', 'harbor', 'grove'].includes(l.kind)) label(ctx, l.name, l.x, l.y + 92, 27, '#ffffff');
}

// Name plates fade out when the camera pulls back to chart distance,
// leaving only the big island names on the cover panorama.
let worldZoom = 1;
export function setWorldZoom(zoom) { worldZoom = zoom; }

export function label(ctx, text, x, y, size = 25, color = '#ffffff') {
  if (worldZoom < 0.58 && size < 32) return;
  ctx.save();
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 26;
  ctx.fillStyle = 'rgba(10,38,54,0.72)';
  roundRect(ctx, x - w / 2, y - size * 0.85, w, size * 1.5, size * 0.7);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - size * 0.08);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// One person, drawn large enough to read at a glance: cloak, scarf, satchel,
// animated legs, and a name when they matter to the voyage.
export function drawPerson(ctx, p, opts = {}) {
  const { cloak = '#147d8a', hair = '#3a2410', walk = 0, face = 1, scale = 1, hero = false } = opts;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(face * scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(0, 4, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
  const step = Math.sin(walk) * 11;
  ctx.strokeStyle = '#31424e'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -26); ctx.lineTo(-6 + step, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7, -26); ctx.lineTo(7 - step, -2); ctx.stroke();
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(-14 + step, -6, 16, 7);
  ctx.fillRect(0 - step, -6, 16, 7);
  // Cloak body with a belt and a swinging arm.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-19, -24);
  ctx.quadraticCurveTo(-23, -66, -11, -78);
  ctx.lineTo(13, -78);
  ctx.quadraticCurveTo(23, -62, 19, -24);
  ctx.quadraticCurveTo(0, -16, -19, -24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(-11, -78); ctx.lineTo(2, -78); ctx.lineTo(-2, -22); ctx.lineTo(-15, -24);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = cloak; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(14, -70); ctx.lineTo(24 - step * 0.6, -42); ctx.stroke();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-19, -40, 38, 9);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-5, -40, 10, 9);
  // Satchel with a rolled chart sticking out — Wren's whole profession.
  if (hero) {
    ctx.fillStyle = '#a06a3c';
    roundRect(ctx, -30, -52, 24, 28, 5); ctx.fill();
    ctx.fillStyle = '#fff6dd';
    ctx.save(); ctx.translate(-24, -58); ctx.rotate(-0.5); ctx.fillRect(-4, -20, 9, 24); ctx.restore();
    ctx.strokeStyle = '#d94f3d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-28, -62); ctx.lineTo(-18, -56); ctx.stroke();
  }
  // Head, hair, scarf.
  ctx.fillStyle = '#f2c094';
  ctx.beginPath(); ctx.arc(1, -94, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(-1, -100, 17, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.arc(-15, -104, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20303a';
  ctx.beginPath(); ctx.arc(9, -93, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#20303a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(9, -86, 5, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  ctx.fillStyle = hero ? '#ffd166' : '#fff6dd';
  ctx.beginPath(); ctx.ellipse(0, -78, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
  if (hero) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-14, -78); ctx.lineTo(-34 - Math.sin(walk * 0.7) * 5, -62);
    ctx.lineTo(-12, -66); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// The skiff: striped hull, big cream sail with a compass rose, wake astern.
export function drawBoat(ctx, boat, time, aboard) {
  ctx.save();
  ctx.translate(boat.x, boat.y);
  const bob = Math.sin(time * 1.8 + boat.x * 0.01) * 4;
  ctx.translate(0, bob);
  ctx.rotate(Math.sin(time * 1.3) * 0.02);
  if (boat.speed > 24) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-boat.vx * 0.22 - i * 26, -boat.vy * 0.22 + 26, 26 + i * 17, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(0,40,60,0.25)';
  ctx.beginPath(); ctx.ellipse(4, 34, 86, 20, 0, 0, Math.PI * 2); ctx.fill();
  // Hull.
  ctx.fillStyle = '#8a4f2a';
  ctx.beginPath();
  ctx.moveTo(-88, 6); ctx.lineTo(88, 6); ctx.lineTo(58, 42); ctx.lineTo(-56, 42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8683a';
  ctx.fillRect(-88, -4, 176, 14);
  ctx.fillStyle = '#147d8a';
  ctx.fillRect(-80, 16, 160, 9);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(66, 24, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-66, 24, 7, 0, Math.PI * 2); ctx.fill();
  // Mast and sail, bellied by the wind.
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -168); ctx.stroke();
  const belly = 26 + Math.sin(time * 2.2) * 5 + clamp(boat.speed * 0.05, 0, 16);
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  ctx.moveTo(4, -162);
  ctx.quadraticCurveTo(58 + belly, -96, 66, -18);
  ctx.lineTo(4, -18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d9c9a8'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#f3e5c3';
  ctx.beginPath();
  ctx.moveTo(-4, -150);
  ctx.quadraticCurveTo(-52 - belly * 0.6, -92, -58, -18);
  ctx.lineTo(-4, -18);
  ctx.closePath(); ctx.fill();
  // Compass rose on the mainsail.
  ctx.save();
  ctx.translate(34, -88);
  ctx.fillStyle = '#d94f3d';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(7, 0); ctx.lineTo(-7, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#147d8a';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Pennant.
  ctx.fillStyle = '#d94f3d';
  ctx.beginPath();
  ctx.moveTo(0, -168);
  ctx.quadraticCurveTo(26, -176 + Math.sin(time * 6) * 4, 44, -164);
  ctx.quadraticCurveTo(24, -158, 0, -156);
  ctx.closePath(); ctx.fill();
  // Lantern at the stern.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(-76, -16, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-76, -4); ctx.lineTo(-76, -24); ctx.stroke();
  ctx.restore();
  if (aboard) {
    drawPerson(ctx, { x: boat.x - 34, y: boat.y - 2 + bob }, { hero: true, cloak: '#147d8a', hair: '#3a2410', walk: 0, face: boat.vx < -8 ? -1 : 1 });
  }
}

export function drawCrab(ctx, crab, time) {
  const scuttle = Math.sin(time * 9 + crab.x) * 3;
  ctx.save();
  ctx.translate(crab.x, crab.y + Math.abs(scuttle) * 0.4);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 12, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c73e2e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(s * 18, 2 + i * 5);
      ctx.lineTo(s * (38 + i * 4), 12 + i * 6 + (i % 2 ? scuttle : -scuttle));
      ctx.stroke();
    }
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(s * 34, -16, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath();
    ctx.moveTo(s * 34, -30); ctx.lineTo(s * 48, -38); ctx.lineTo(s * 42, -20);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 21, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0714f';
  ctx.beginPath(); ctx.ellipse(0, -6, 21, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c73e2e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-9, -16); ctx.lineTo(-11, -28); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, -16); ctx.lineTo(11, -28); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-11, -30, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -30, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20303a';
  ctx.beginPath(); ctx.arc(-11, -30, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -30, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Glinting pickups: shards, herbs, oil, shells — each with its own silhouette.
export function drawPickup(ctx, kind, x, y, time) {
  const bob = Math.sin(time * 3 + x * 0.05) * 5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 16 - bob, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  if (kind === 'shard') {
    const glow = ctx.createRadialGradient(0, -8, 2, 0, -8, 44);
    glow.addColorStop(0, 'rgba(255,209,102,0.8)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -8, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath();
    ctx.moveTo(-20, 12); ctx.lineTo(-8, -30); ctx.lineTo(22, -18); ctx.lineTo(16, 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b8862b'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#d94f3d'; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(-12, 6); ctx.quadraticCurveTo(2, -14, 14, -8); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d94f3d';
    ctx.beginPath(); ctx.arc(14, -8, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'herb') {
    ctx.strokeStyle = '#2e9e57'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.quadraticCurveTo(i * 9, -8, i * 14, -30 - Math.abs(i) * -4);
      ctx.stroke();
    }
    ctx.fillStyle = '#7fd1c0';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.arc(i * 14, -30, 7, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'oil') {
    drawBarrel(ctx, 0, 0, '#d94f3d');
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -34); ctx.quadraticCurveTo(9, -20, 0, -14); ctx.quadraticCurveTo(-9, -20, 0, -34);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd9e8';
    ctx.beginPath(); ctx.arc(0, 2, 17, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e58eab'; ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(i * 8, -12 + Math.abs(i) * 3); ctx.stroke();
    }
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath(); ctx.arc(0, -2, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Objective pillar of light plus a bouncing arrow: impossible to lose.
export function drawObjectiveMarker(ctx, x, y, time, text) {
  const g = ctx.createLinearGradient(x, y - 340, x, y);
  g.addColorStop(0, 'rgba(255,209,102,0)');
  g.addColorStop(1, 'rgba(255,209,102,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 26, y - 340, 52, 340);
  ctx.strokeStyle = 'rgba(255,209,102,0.9)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 52 + Math.sin(time * 3) * 8, 18, 0, 0, Math.PI * 2);
  ctx.stroke();
  const bounce = Math.sin(time * 4) * 10;
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 108 + bounce);
  ctx.lineTo(x - 26, y - 152 + bounce);
  ctx.lineTo(x + 26, y - 152 + bounce);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a5a00';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', x, y - 158 + bounce);
  if (text) label(ctx, text, x, y - 196 + bounce, 27, '#ffe9a8');
}

export function drawCloudsAndBirds(ctx, view, time, weather) {
  ctx.save();
  ctx.fillStyle = weather === 'Squall' ? 'rgba(70,90,110,0.35)' : 'rgba(255,255,255,0.30)';
  for (let i = 0; i < 7; i++) {
    const speed = weather === 'Squall' ? 46 : 17;
    const cx = ((i * 613 + time * speed) % (WORLD.w + 600)) - 300;
    const cy = 180 + ((i * 389) % 1900);
    if (cx < view.x - 320 || cx > view.x + view.w + 320 || cy < view.y - 200 || cy > view.y + view.h + 200) continue;
    for (const [dx, dy, r] of [[0, 0, 74], [66, 10, 54], [-66, 12, 50], [22, -24, 48]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, r * 1.5, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(20,50,70,0.75)';
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 457 + time * (34 + i * 3)) % (WORLD.w + 400)) - 200;
    const by = 260 + ((i * 271) % 1600) + Math.sin(time * 2 + i) * 16;
    const flap = Math.sin(time * 7 + i * 2) * 8;
    ctx.beginPath();
    ctx.moveTo(bx - 20, by - flap);
    ctx.quadraticCurveTo(bx - 6, by + 5, bx, by);
    ctx.quadraticCurveTo(bx + 6, by + 5, bx + 20, by - flap);
    ctx.stroke();
  }
  ctx.restore();
}

// Night tint, rain and stars, kept gentle so the world stays readable.
export function drawAtmosphere(ctx, w, h, state) {
  const light = daylight(state.hour);
  if (light < 0.92) {
    ctx.fillStyle = `rgba(16,28,72,${(0.92 - light) * 0.52})`;
    ctx.fillRect(0, 0, w, h);
    if (light < 0.4) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 90; i++) {
        const sx = (i * 173) % w, sy = (i * 97) % Math.floor(h * 0.6);
        ctx.globalAlpha = 0.35 + ((i * 37) % 60) / 100;
        ctx.fillRect(sx, sy, 3, 3);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f7efda';
      ctx.beginPath(); ctx.arc(w - 150, 104, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(16,28,72,0.9)';
      ctx.beginPath(); ctx.arc(w - 132, 94, 30, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.weather === 'Squall') {
    ctx.strokeStyle = 'rgba(200,230,250,0.55)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 110; i++) {
      const rx = (i * 131 + state.time * 620) % (w + 120) - 60;
      const ry = (i * 89 + state.time * 900) % (h + 80) - 40;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 9, ry + 30); ctx.stroke();
    }
  }
}
