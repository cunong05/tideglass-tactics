// Rendering: the board, terrain art, unit silhouettes, move/range overlays,
// the initiative ribbon, side panels, forecasts, title and end screens.
// Everything is drawn with canvas paths — no image files, no network.
import { ABILITIES, BOARD_X, BOARD_Y, COLS, MAPS, ROWS, TILE } from './config.js';
import { activeUnit, livingSide, terrainAt, terrainChar, unitAt } from './state.js';
import { effectiveMove, forecast } from './combat.js';
import { key } from './pathfinding.js';

export const W = 1280, H = 720;
const FONT = '"Segoe UI", system-ui, sans-serif';

export function tileCenter(x, y) { return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 }; }
export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE), y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

// Clickable rectangles, shared with input.js so what you see is what you click.
export function abilityButtons(battle) {
  const unit = activeUnit(battle);
  if (!unit || unit.side !== 'player' || battle.phase !== 'player') return [];
  return unit.abilities.map((abilityKey, i) => ({
    kind: 'ability', abilityKey, x: BOARD_X + i * 178, y: 662, w: 170, h: 46,
    label: `${i + 1} ${ABILITIES[abilityKey].icon} ${ABILITIES[abilityKey].name}`,
  }));
}
export function endTurnButton(battle) {
  if (battle.phase !== 'player') return null;
  return { kind: 'end', x: BOARD_X + 3 * 178, y: 662, w: 170, h: 46, label: '⏵ Wait / End Turn' };
}
export function titleButtons() {
  return MAPS.map((m, i) => ({ kind: 'mission', mapIndex: i, x: 340, y: 402 + i * 62, w: 600, h: 50, label: m.name }));
}
export function endButtons(battle, screen) {
  const buttons = [];
  if (screen === 'victory' && battle.mapIndex < MAPS.length - 1)
    buttons.push({ kind: 'next', x: 440, y: 520, w: 400, h: 52, label: '▶ Next Mission' });
  if (screen === 'campaign')
    buttons.push({ kind: 'again', x: 440, y: 520, w: 400, h: 52, label: '↻ Play the Campaign Again' });
  buttons.push({ kind: 'retry', x: 440, y: screen === 'defeat' ? 520 : 584, w: 190, h: 46, label: '↻ Replay Map' });
  buttons.push({ kind: 'title', x: 650, y: screen === 'defeat' ? 520 : 584, w: 190, h: 46, label: '⌂ Title' });
  return buttons;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = 'rgba(13,20,32,0.92)') {
  rr(ctx, x, y, w, h, 12); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,230,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size = 14, color = '#e8f1f8', align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxWidth, size = 13, color = '#c7d8e6', lineHeight = 17) {
  ctx.font = `500 ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + ' ' + word).width > maxWidth && line) {
      text(ctx, line, x, yy, size, color, 'left', 500); line = word; yy += lineHeight;
    } else line = line ? line + ' ' + word : word;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', 500);
  return yy + lineHeight;
}
const seeded = (x, y, n) => { let v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };

export function drawScene(ctx, battle, view) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0d1b2e'); grad.addColorStop(0.55, '#12283f'); grad.addColorStop(1, '#0a1420');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // Distant tide-glass shards and stars.
  for (let i = 0; i < 90; i++) {
    const x = seeded(i, 3, 1) * W, y = seeded(i, 7, 2) * 130;
    ctx.fillStyle = `rgba(190,225,255,${0.25 + seeded(i, 1, 3) * 0.6})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.save();
  if (battle.shake > 0.2) ctx.translate((Math.random() - 0.5) * battle.shake, (Math.random() - 0.5) * battle.shake);
  if (view.screen === 'title') drawTitle(ctx, battle, view);
  else {
    drawInitiativeRibbon(ctx, battle);
    drawBoard(ctx, battle, view);
    drawLeftPanel(ctx, battle, view);
    drawRightPanel(ctx, battle, view);
    drawBottomBar(ctx, battle, view);
    drawFloaters(ctx, battle);
    if (battle.message && battle.time < battle.messageUntil) drawBanner(ctx, battle.message);
    if (view.screen === 'victory' || view.screen === 'defeat' || view.screen === 'campaign') drawEndScreen(ctx, battle, view);
    if (view.help) drawHelp(ctx);
  }
  ctx.restore();
}

function drawBanner(ctx, message) {
  panel(ctx, 390, 58, 500, 44, 'rgba(20,34,52,0.94)');
  text(ctx, message, 640, 81, 20, '#ffe082', 'center', 800);
}

// The turn order, always visible: fastest first, heroes blue, rust red, active unit lit.
function drawInitiativeRibbon(ctx, battle) {
  text(ctx, 'TIDEGLASS TACTICS', 16, 26, 17, '#9fd8f0', 'left', 800);
  text(ctx, `ROUND ${battle.round}`, 16, 50, 13, '#ffe082', 'left', 800);
  text(ctx, 'TURN ORDER →', 196, 26, 11, '#8fb6cc', 'left', 700);
  const order = battle.order;
  const chipW = Math.min(58, 1040 / Math.max(1, order.length));
  order.forEach((unit, i) => {
    const x = 196 + i * (chipW + 4), active = i === battle.turnIndex && battle.phase !== 'over';
    const y = active ? 34 : 40, h = active ? 58 : 46;
    rr(ctx, x, y, chipW, h, 9);
    ctx.fillStyle = !unit.alive ? 'rgba(60,64,72,0.85)' : unit.side === 'player' ? 'rgba(28,74,120,0.95)' : 'rgba(112,42,32,0.95)';
    ctx.fill();
    ctx.strokeStyle = active ? '#ffe082' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 3 : 1; ctx.stroke();
    drawUnitShape(ctx, unit, x + chipW / 2, y + h / 2 - 4, active ? 15 : 12, battle.time);
    if (!unit.alive) { text(ctx, '✕', x + chipW / 2, y + h / 2, 22, '#ef9a9a', 'center', 800); }
    else {
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x + 5, y + h - 10, chipW - 10, 5);
      ctx.fillStyle = unit.hp > unit.maxHp * 0.35 ? '#66bb6a' : '#ef5350';
      ctx.fillRect(x + 5, y + h - 10, (chipW - 10) * Math.max(0, unit.hp / unit.maxHp), 5);
    }
    if (active) text(ctx, '▼', x + chipW / 2, y - 8, 13, '#ffe082', 'center', 800);
  });
}

function drawBoard(ctx, battle, view) {
  // Board frame with a soft glow.
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14);
  ctx.fillStyle = 'rgba(8,14,24,0.9)'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,240,0.5)'; ctx.lineWidth = 2; ctx.stroke();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, battle, x, y);

  const unit = activeUnit(battle);
  // Move range: blue wash with movement-cost pips. Attack range: red wash. Never hiding the board.
  if (view.reach && battle.phase === 'player') {
    for (const [k, cost] of view.reach.cost) {
      const [x, y] = k.split(',').map(Number);
      if (x === unit.x && y === unit.y) continue;
      ctx.fillStyle = 'rgba(41,182,246,0.52)';
      ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(144,202,249,0.8)'; ctx.lineWidth = 1;
      ctx.strokeRect(BOARD_X + x * TILE + 2.5, BOARD_Y + y * TILE + 2.5, TILE - 5, TILE - 5);
      text(ctx, String(cost), BOARD_X + x * TILE + 11, BOARD_Y + y * TILE + 11, 11, '#e3f2fd', 'center', 800);
    }
  }
  if (view.abilityTiles) {
    for (const t of view.abilityTiles) {
      const target = unitAt(battle, t.x, t.y);
      ctx.fillStyle = target && target.side !== unit.side ? 'rgba(239,83,80,0.62)' : 'rgba(239,83,80,0.42)';
      ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,138,128,0.9)';
      ctx.strokeRect(BOARD_X + t.x * TILE + 2.5, BOARD_Y + t.y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (view.blastTiles) for (const t of view.blastTiles) {
    ctx.fillStyle = 'rgba(255,143,0,0.72)';
    ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
    text(ctx, '✺', BOARD_X + t.x * TILE + TILE / 2, BOARD_Y + t.y * TILE + TILE / 2, 22, '#fff3e0', 'center', 800);
  }
  // Hover path preview: dotted route with the cost at the end.
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = '#fff59d'; ctx.lineWidth = 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((p, i) => { const c = tileCenter(p.x, p.y); i ? ctx.lineTo(c.px, c.py) : ctx.moveTo(c.px, c.py); });
    ctx.stroke(); ctx.setLineDash([]);
    const last = view.path[view.path.length - 1], c = tileCenter(last.x, last.y);
    ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(c.px, c.py, 6, 0, 7); ctx.fill();
  }
  // Cursor / hover frame.
  const focus = view.hover || battle.cursor;
  if (focus) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.strokeRect(BOARD_X + focus.x * TILE + 1.5, BOARD_Y + focus.y * TILE + 1.5, TILE - 3, TILE - 3);
  }

  // Units, back row first so fronts overlap naturally.
  const sorted = battle.units.filter(u => u.alive).slice().sort((a, b) => a.drawY - b.drawY);
  for (const u of sorted) drawUnit(ctx, battle, u);

  // Projectiles and particles.
  for (const p of battle.projectiles) {
    const px = BOARD_X + (p.x0 + (p.x1 - p.x0) * p.t) * TILE;
    const py = BOARD_Y + (p.y0 + (p.y1 - p.y0) * p.t) * TILE - Math.sin(p.t * Math.PI) * 26;
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(px, py, p.kind === 'aoe' ? 8 : 5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(px, py, 2.4, 0, 7); ctx.fill();
  }
  for (const p of battle.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.7);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(BOARD_X + p.x * TILE, BOARD_Y + p.y * TILE, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTile(ctx, battle, x, y) {
  const ch = terrainChar(battle, x, y);
  const t = terrainAt(battle, x, y);
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  ctx.fillStyle = (x + y) % 2 ? t.color : t.color2;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(10,20,16,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (ch === '.' || ch === ',') {
    ctx.strokeStyle = 'rgba(220,255,210,0.35)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const gx = px + 10 + seeded(x, y, i) * 40, gy = py + 14 + seeded(y, x, i + 9) * 36;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 7); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8); ctx.stroke();
    }
    if (seeded(x, y, 21) > 0.82) { ctx.fillStyle = '#ffe082'; ctx.beginPath(); ctx.arc(px + 14 + seeded(x, y, 22) * 32, py + 14 + seeded(x, y, 23) * 32, 2.6, 0, 7); ctx.fill(); }
  } else if (ch === 'f') {
    for (const [ox, oy, s] of [[-13, 4, 1], [12, 6, 0.85], [0, -8, 1.1]]) {
      ctx.fillStyle = '#4e342e'; ctx.fillRect(cx + ox - 2.5, cy + oy + 8 * s, 5, 10 * s);
      ctx.fillStyle = '#1e4d2e';
      ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy - 22 * s); ctx.lineTo(cx + ox - 14 * s, cy + oy + 10 * s); ctx.lineTo(cx + ox + 14 * s, cy + oy + 10 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e6b40';
      ctx.beginPath(); ctx.moveTo(cx + ox, cy + oy - 22 * s); ctx.lineTo(cx + ox - 9 * s, cy + oy + 2 * s); ctx.lineTo(cx + ox + 9 * s, cy + oy + 2 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(cx + ox + 5 * s, cy + oy - 2 * s, 2.4, 0, 7); ctx.fill();
    }
  } else if (ch === 'h') {
    ctx.fillStyle = 'rgba(255,236,200,0.5)';
    ctx.beginPath(); ctx.moveTo(px + 6, py + TILE - 8); ctx.lineTo(cx, py + 10); ctx.lineTo(px + TILE - 6, py + TILE - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.moveTo(cx - 9, py + 24); ctx.lineTo(cx, py + 10); ctx.lineTo(cx + 9, py + 24); ctx.lineTo(cx + 3, py + 20); ctx.lineTo(cx - 3, py + 26); ctx.closePath(); ctx.fill();
    text(ctx, '▲', px + TILE - 11, py + 11, 11, '#ffe082', 'center', 800);
  } else if (ch === 'w') {
    ctx.strokeStyle = 'rgba(200,240,255,0.65)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 15, off = seeded(x, y, i) * 10;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy); ctx.quadraticCurveTo(px + 20 + off, wy - 5, px + 32 + off, wy);
      ctx.quadraticCurveTo(px + 42 + off, wy + 4, px + 50, wy); ctx.stroke();
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#6d7285'; ctx.fillRect(px + 8, py + 16, TILE - 16, TILE - 20);
    ctx.fillStyle = '#82889c'; ctx.fillRect(px + 8, py + 16, TILE - 16, 8);
    ctx.strokeStyle = 'rgba(30,32,42,0.6)';
    ctx.beginPath(); ctx.moveTo(px + 14, py + 30); ctx.lineTo(px + 30, py + 42); ctx.lineTo(px + 24, py + TILE - 8); ctx.stroke();
    ctx.fillStyle = '#9aa0b4'; ctx.fillRect(px + 12, py + 6, 10, 14); ctx.fillRect(px + TILE - 22, py + 10, 9, 10);
  } else if (ch === 's') {
    ctx.strokeStyle = '#fff59d'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fffde7';
    ctx.fillRect(cx - 3, cy - 13, 6, 26); ctx.fillRect(cx - 10, cy - 6, 20, 6);
    text(ctx, '+4', px + TILE - 13, py + 11, 11, '#fff59d', 'center', 800);
  } else if (ch === 'b') {
    ctx.fillStyle = '#a67c52';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 6 + i * 14, TILE - 8, 10);
    ctx.strokeStyle = 'rgba(60,40,20,0.7)';
    for (let i = 0; i < 4; i++) ctx.strokeRect(px + 4.5, py + 6.5 + i * 14, TILE - 9, 9);
  }
}

function drawUnit(ctx, battle, unit) {
  const px = BOARD_X + unit.drawX * TILE + TILE / 2;
  const py = BOARD_Y + unit.drawY * TILE + TILE / 2;
  const active = activeUnit(battle) === unit && battle.phase !== 'over';
  // Team ring + active pulse.
  ctx.strokeStyle = unit.side === 'player' ? 'rgba(100,181,246,0.95)' : 'rgba(239,83,80,0.95)';
  ctx.lineWidth = active ? 3.5 : 2;
  ctx.beginPath(); ctx.ellipse(px, py + 20, 21, 8, 0, 0, 7); ctx.stroke();
  if (active) {
    const pulse = 24 + Math.sin(battle.time * 5) * 3;
    ctx.strokeStyle = 'rgba(255,224,130,0.95)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(px, py + 20, pulse, 10, 0, 0, 7); ctx.stroke();
    text(ctx, '▼', px, py - 40 + Math.sin(battle.time * 5) * 2.5, 16, '#ffe082', 'center', 800);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + 21, 17, 6, 0, 0, 7); ctx.fill();
  drawUnitShape(ctx, unit, px, py, unit.boss ? 27 : 21, battle.time);
  if (unit.flash > 0) {
    ctx.globalAlpha = unit.flash * 0.75; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px, py, 22, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  // HP bar with the number, status pips above it.
  const bw = 44, bx = px - bw / 2, by = py + 26;
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; rr(ctx, bx - 1, by - 1, bw + 2, 11, 3); ctx.fill();
  ctx.fillStyle = unit.hp > unit.maxHp * 0.35 ? (unit.side === 'player' ? '#66bb6a' : '#ef5350') : '#ffca28';
  if (unit.hp / unit.maxHp <= 0.35) ctx.fillStyle = '#ef5350';
  rr(ctx, bx, by, bw * Math.max(0, unit.hp / unit.maxHp), 9, 3); ctx.fill();
  text(ctx, `${Math.max(0, unit.hp)}`, px, by + 4.5, 10, '#ffffff', 'center', 800);
  const statuses = Object.keys(unit.status);
  const icons = { poison: '☣', pinned: '⚓', guarding: '⬢', surged: '≈' };
  statuses.forEach((s, i) => text(ctx, icons[s] || '•', px - 14 + i * 14, py - 30, 13, '#ce93d8', 'center', 800));
}

// Distinct silhouettes per class: shield, bow, hood, cross, lance, husk, spitter, brute, wraith, boss.
export function drawUnitShape(ctx, unit, px, py, r, time = 0) {
  const bob = Math.sin(time * 2.4 + unit.bob) * 1.6;
  py += bob * (r / 21);
  const c = unit.color, d = unit.dark;
  ctx.lineJoin = 'round';
  const body = (w, h, color) => { ctx.fillStyle = color; rr(ctx, px - w / 2, py - h / 2 + 4, w, h, w * 0.38); ctx.fill(); };
  const head = (hr, skin = '#f2c99a') => { ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(px, py - r * 0.72, hr, 0, 7); ctx.fill(); };
  const eyes = (dy = 0, color = '#263238') => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px - r * 0.18, py - r * 0.72 + dy, Math.max(1.4, r * 0.07), 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(px + r * 0.18, py - r * 0.72 + dy, Math.max(1.4, r * 0.07), 0, 7); ctx.fill();
  };
  if (unit.shape === 'shield') {
    body(r * 1.25, r * 1.5, d); head(r * 0.42); eyes();
    ctx.fillStyle = '#90caf9'; ctx.beginPath(); ctx.arc(px, py - r * 0.95, r * 0.46, Math.PI, 0); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(px - r * 0.62, py - r * 0.25); ctx.lineTo(px + r * 0.62, py - r * 0.25);
    ctx.lineTo(px + r * 0.5, py + r * 0.55); ctx.lineTo(px, py + r * 0.95); ctx.lineTo(px - r * 0.5, py + r * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e3f2fd'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '≈', px, py + r * 0.18, r * 0.8, '#ffffff', 'center', 800);
  } else if (unit.shape === 'bow') {
    body(r * 1.05, r * 1.45, d); head(r * 0.4); eyes();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, py - r * 0.8, r * 0.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#d7a86a'; ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath(); ctx.arc(px + r * 0.72, py, r * 0.85, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(px + r * 0.72 + Math.cos(-1.25) * r * 0.85, py + Math.sin(-1.25) * r * 0.85);
    ctx.lineTo(px + r * 0.72 + Math.cos(1.25) * r * 0.85, py + Math.sin(1.25) * r * 0.85); ctx.stroke();
    ctx.strokeStyle = '#fff59d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + r * 0.1, py); ctx.lineTo(px + r * 1.45, py); ctx.stroke();
  } else if (unit.shape === 'hood') {
    ctx.fillStyle = d; ctx.beginPath();
    ctx.moveTo(px, py - r * 1.35); ctx.lineTo(px - r * 0.75, py + r * 0.95); ctx.lineTo(px + r * 0.75, py + r * 0.95);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(px, py - r * 1.35); ctx.lineTo(px - r * 0.45, py + r * 0.95); ctx.lineTo(px + r * 0.45, py + r * 0.95);
    ctx.closePath(); ctx.fill();
    head(r * 0.36, '#e8b48a'); eyes(1);
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = Math.max(2, r * 0.13);
    ctx.beginPath(); ctx.moveTo(px + r * 0.8, py + r * 0.9); ctx.lineTo(px + r * 0.95, py - r * 0.9); ctx.stroke();
    ctx.fillStyle = '#ff7043'; ctx.beginPath(); ctx.arc(px + r * 0.97, py - r * 1.02, r * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe082'; ctx.beginPath(); ctx.arc(px + r * 0.97, py - r * 1.02, r * 0.15, 0, 7); ctx.fill();
  } else if (unit.shape === 'cross') {
    body(r * 1.1, r * 1.5, '#f5f0e1'); head(r * 0.4, '#c98d64'); eyes();
    ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(px, py - r * 0.88, r * 0.44, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#26a69a';
    ctx.fillRect(px - r * 0.13, py - r * 0.18, r * 0.26, r * 0.85);
    ctx.fillRect(px - r * 0.4, py + r * 0.05, r * 0.8, r * 0.26);
    ctx.strokeStyle = '#26a69a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py + r * 0.22, r * 0.52, 0, 7); ctx.stroke();
  } else if (unit.shape === 'lance') {
    body(r * 1.05, r * 1.45, d); head(r * 0.4); eyes();
    ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(px - r * 0.4, py - r * 1.0); ctx.lineTo(px + r * 0.15, py - r * 1.55); ctx.lineTo(px + r * 0.45, py - r * 0.95);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath(); ctx.moveTo(px - r * 0.7, py + r * 0.95); ctx.lineTo(px + r * 1.25, py - r * 1.25); ctx.stroke();
    ctx.fillStyle = '#eceff1'; ctx.beginPath();
    ctx.moveTo(px + r * 1.25, py - r * 1.25); ctx.lineTo(px + r * 0.95, py - r * 1.15); ctx.lineTo(px + r * 1.12, py - r * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b39ddb'; ctx.beginPath();
    ctx.moveTo(px - r * 0.5, py - r * 0.2); ctx.lineTo(px - r * 1.05, py + r * 0.75); ctx.lineTo(px - r * 0.25, py + r * 0.7);
    ctx.closePath(); ctx.fill();
  } else if (unit.shape === 'husk') {
    body(r * 1.3, r * 1.5, d);
    ctx.fillStyle = c; rr(ctx, px - r * 0.55, py - r * 1.05, r * 1.1, r * 0.95, r * 0.3); ctx.fill();
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath(); ctx.moveTo(px - r * 0.5, py - r * 1.0); ctx.lineTo(px - r * 0.95, py - r * 1.45); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + r * 0.5, py - r * 1.0); ctx.lineTo(px + r * 0.95, py - r * 1.45); ctx.stroke();
    ctx.fillStyle = '#ffecb3';
    ctx.beginPath(); ctx.arc(px - r * 0.22, py - r * 0.62, r * 0.11, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(px + r * 0.22, py - r * 0.62, r * 0.11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px - r * 0.3, py - r * 0.32); ctx.lineTo(px + r * 0.3, py - r * 0.32); ctx.stroke();
    ctx.strokeStyle = '#a1887f'; ctx.lineWidth = Math.max(2, r * 0.15);
    ctx.beginPath(); ctx.moveTo(px + r * 0.62, py); ctx.lineTo(px + r * 1.15, py + r * 0.5); ctx.stroke();
  } else if (unit.shape === 'spitter') {
    ctx.fillStyle = d; ctx.beginPath(); ctx.ellipse(px, py + r * 0.25, r * 0.78, r * 0.85, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(px, py + r * 0.42, r * 0.55, r * 0.58, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#cddc39'; ctx.beginPath(); ctx.arc(px, py - r * 0.62, r * 0.46, 0, 7); ctx.fill();
    ctx.fillStyle = '#33691e';
    ctx.beginPath(); ctx.arc(px - r * 0.18, py - r * 0.72, r * 0.09, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(px + r * 0.18, py - r * 0.72, r * 0.09, 0, 7); ctx.fill();
    ctx.fillStyle = '#558b2f'; ctx.beginPath(); ctx.ellipse(px, py - r * 0.38, r * 0.2, r * 0.13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#aed581';
    for (const [ox, oy] of [[-0.45, 0.1], [0.4, 0.55], [-0.2, 0.75]]) { ctx.beginPath(); ctx.arc(px + ox * r, py + oy * r, r * 0.13, 0, 7); ctx.fill(); }
  } else if (unit.shape === 'brute' || unit.shape === 'boss') {
    body(r * 1.7, r * 1.65, d);
    ctx.fillStyle = c; rr(ctx, px - r * 0.72, py - r * 1.12, r * 1.44, r * 1.0, r * 0.32); ctx.fill();
    ctx.fillStyle = '#4e342e';
    ctx.fillRect(px - r * 1.05, py - r * 0.5, r * 0.42, r * 1.15);
    ctx.fillRect(px + r * 0.63, py - r * 0.5, r * 0.42, r * 1.15);
    ctx.fillStyle = '#ffe082';
    ctx.beginPath(); ctx.arc(px - r * 0.28, py - r * 0.68, r * 0.12, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(px + r * 0.28, py - r * 0.68, r * 0.12, 0, 7); ctx.fill();
    // Furnace core in the chest.
    const glow = 0.75 + Math.sin(time * 4 + unit.bob) * 0.25;
    ctx.fillStyle = `rgba(255,112,67,${glow})`;
    ctx.beginPath(); ctx.arc(px, py + r * 0.28, r * 0.42, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe082'; ctx.beginPath(); ctx.arc(px, py + r * 0.28, r * 0.2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py + r * 0.28, r * 0.5, 0, 7); ctx.stroke();
    if (unit.shape === 'boss') {
      ctx.fillStyle = '#ffcc80';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(px + i * r * 0.32 - r * 0.13, py - r * 1.12);
        ctx.lineTo(px + i * r * 0.32, py - r * 1.62);
        ctx.lineTo(px + i * r * 0.32 + r * 0.13, py - r * 1.12);
        ctx.closePath(); ctx.fill();
      }
      text(ctx, '♨', px, py - r * 0.98, r * 0.7, '#fff3e0', 'center', 800);
    }
  } else if (unit.shape === 'wraith') {
    ctx.fillStyle = 'rgba(207,216,220,0.92)';
    ctx.beginPath();
    ctx.moveTo(px - r * 0.68, py + r * 0.95);
    ctx.quadraticCurveTo(px - r * 0.85, py - r * 0.9, px, py - r * 1.2);
    ctx.quadraticCurveTo(px + r * 0.85, py - r * 0.9, px + r * 0.68, py + r * 0.95);
    for (let i = 0; i < 4; i++) ctx.lineTo(px + r * (0.42 - i * 0.28), py + r * (0.62 + (i % 2) * 0.3));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.ellipse(px - r * 0.24, py - r * 0.55, r * 0.13, r * 0.2, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + r * 0.24, py - r * 0.55, r * 0.13, r * 0.2, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px, py - r * 0.12, r * 0.14, r * 0.22, 0, 0, 7); ctx.fill();
  }
}

function drawLeftPanel(ctx, battle, view) {
  panel(ctx, 12, 104, 176, 604);
  text(ctx, battle.map.name.split('—')[0].trim().toUpperCase(), 24, 126, 13, '#ffe082', 'left', 800);
  wrap(ctx, battle.map.name.split('—')[1]?.trim() || '', 24, 146, 152, 15, '#ffffff', 19);
  let y = wrap(ctx, battle.map.objective, 24, 186, 152, 12.5, '#b9d2e4', 16);
  y += 8;
  text(ctx, `⚔ Enemies left: ${livingSide(battle, 'enemy').length}`, 24, y, 14, '#ffab91', 'left', 800); y += 24;
  text(ctx, `🛡 Heroes standing: ${livingSide(battle, 'player').length}`, 24, y, 14, '#90caf9', 'left', 800); y += 30;
  text(ctx, 'YOUR SQUAD', 24, y, 11, '#8fb6cc', 'left', 800); y += 20;
  for (const u of battle.units.filter(u => u.side === 'player')) {
    drawUnitShape(ctx, u, 40, y + 4, 13, battle.time);
    text(ctx, u.cls, 62, y - 4, 12.5, u.alive ? '#ffffff' : '#78909c', 'left', 700);
    text(ctx, u.alive ? `HP ${u.hp}/${u.maxHp} · SPD ${u.speed}` : 'ROUTED', 62, y + 12, 11, u.alive ? '#a9c6da' : '#ef9a9a', 'left', 600);
    y += 40;
  }
  y += 4;
  text(ctx, 'TERRAIN', 24, y, 11, '#8fb6cc', 'left', 800); y += 19;
  const legend = [['f', 'Wood: cover −25% hit'], ['h', 'Hill: +1 range, +2 dmg'], ['w', 'Water: impassable'], ['#', 'Ruin: blocks sight'], ['s', 'Shrine: heals 4/turn']];
  for (const [ch, label] of legend) {
    const fake = { map: { rows: [ch] } };
    ctx.save();
    ctx.translate(24, y - 11);
    ctx.scale(22 / TILE, 22 / TILE);
    ctx.translate(-BOARD_X, -BOARD_Y);
    drawTile(ctx, fake, 0, 0);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.strokeRect(24.5, y - 10.5, 21, 21);
    text(ctx, label, 52, y, 11, '#c7d8e6', 'left', 600);
    y += 26;
  }
  y += 4;
  wrap(ctx, 'Click blue to move, red to strike. H: help · M: ' + (view.muted ? 'unmute' : 'mute'), 24, y, 152, 11.5, '#ffe082', 15);
}

function drawRightPanel(ctx, battle, view) {
  panel(ctx, 932, 104, 336, 604);
  const unit = activeUnit(battle);
  const focus = view.hoverUnit || unit;
  let y = 128;
  if (focus) {
    drawUnitShape(ctx, focus, 972, y + 14, 24, battle.time);
    text(ctx, focus.name, 1006, y + 2, 16, '#ffffff', 'left', 800);
    text(ctx, `${focus.cls} · ${focus.side === 'player' ? 'Hero' : 'Enemy'}${focus.boss ? ' · BOSS' : ''}`, 1006, y + 24, 12.5, focus.side === 'player' ? '#90caf9' : '#ffab91', 'left', 700);
    y += 56;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, 948, y, 304, 16, 5); ctx.fill();
    ctx.fillStyle = focus.hp > focus.maxHp * 0.35 ? '#66bb6a' : '#ef5350';
    rr(ctx, 948, y, 304 * Math.max(0, focus.hp / focus.maxHp), 16, 5); ctx.fill();
    text(ctx, `HP ${Math.max(0, focus.hp)} / ${focus.maxHp}`, 1100, y + 8, 12, '#ffffff', 'center', 800);
    y += 30;
    text(ctx, `Move ${effectiveMove(focus)}   Speed ${focus.speed}   Armour ${focus.armor}`, 948, y, 13.5, '#d7e7f2', 'left', 700);
    y += 22;
    for (const abilityKey of focus.abilities) {
      const a = ABILITIES[abilityKey];
      const selected = battle.selectedAbility === abilityKey && focus === unit;
      if (selected) { rr(ctx, 944, y - 10, 312, 34, 7); ctx.fillStyle = 'rgba(255,213,79,0.18)'; ctx.fill(); ctx.strokeStyle = '#ffd54f'; ctx.stroke(); }
      text(ctx, `${a.icon} ${a.name}`, 948, y, 13, selected ? '#ffe082' : '#ffffff', 'left', 700);
      text(ctx, a.kind === 'heal' ? `heal ${a.power}` : a.power ? `${a.power} dmg · rng ${a.range[0]}–${a.range[1]}` : `rng ${a.range[0]}–${a.range[1]}`, 1252, y, 12, '#a9c6da', 'right', 600);
      y += 20;
      y = wrap(ctx, a.desc, 948, y, 304, 11.5, '#9db9cc', 14) + 4;
    }
  }
  // Forecast box: exactly what will happen if you click, and why it might miss.
  if (view.forecast) {
    const f = view.forecast;
    panel(ctx, 944, y + 2, 312, 92, 'rgba(64,32,24,0.95)');
    text(ctx, `FORECAST — ${f.ability.name}`, 958, y + 20, 13, '#ffcc80', 'left', 800);
    text(ctx, `${f.hit}% to hit · ${f.damage} damage`, 958, y + 44, 17, '#ffffff', 'left', 800);
    text(ctx, f.target.hp - f.damage <= 0 ? `☠ ${f.target.name} would be ROUTED` : `${f.target.name}: HP ${f.target.hp} → ${f.target.hp - f.damage}`, 958, y + 66, 13, '#ffab91', 'left', 700);
    if (f.notes.length) text(ctx, f.notes.join(' · '), 958, y + 84, 11.5, '#d7ccc8', 'left', 600);
    y += 104;
  } else if (view.hover) {
    const t = terrainAt(battle, view.hover.x, view.hover.y);
    panel(ctx, 944, y + 2, 312, 56, 'rgba(24,42,60,0.95)');
    text(ctx, `${t.name} (${view.hover.x + 1},${view.hover.y + 1})`, 958, y + 20, 13.5, '#ffffff', 'left', 800);
    const bits = [];
    if (t.move > 20) bits.push('impassable'); else bits.push(`move cost ${t.move}`);
    if (t.cover) bits.push(`cover −${t.cover}% hit`);
    if (t.rangeBonus) bits.push('+1 range, +2 dmg');
    if (t.heal) bits.push(`heals ${t.heal}/turn`);
    if (t.blocksSight) bits.push('blocks sight');
    text(ctx, bits.join(' · '), 958, y + 42, 12.5, '#b9d2e4', 'left', 600);
    y += 66;
  }
  y = Math.max(y + 8, 470);
  text(ctx, 'COMBAT LOG', 948, y, 11, '#8fb6cc', 'left', 800); y += 18;
  for (const line of battle.log.slice(0, 6)) {
    y = wrap(ctx, '· ' + line, 948, y, 304, 11.5, '#c7d8e6', 14) + 1;
    if (y > 640) break;
  }
}

function drawBottomBar(ctx, battle, view) {
  const unit = activeUnit(battle);
  if (battle.phase === 'enemy' && unit) {
    panel(ctx, BOARD_X, 662, 720, 46, 'rgba(64,28,24,0.95)');
    text(ctx, `☠ ${unit.name} is moving…`, BOARD_X + 360, 685, 16, '#ffab91', 'center', 800);
    return;
  }
  if (battle.phase !== 'player' || !unit) return;
  for (const button of [...abilityButtons(battle), endTurnButton(battle)].filter(Boolean)) {
    const selected = button.abilityKey && battle.selectedAbility === button.abilityKey;
    const hovered = view.mouse && view.mouse.x >= button.x && view.mouse.x <= button.x + button.w && view.mouse.y >= button.y && view.mouse.y <= button.y + button.h;
    rr(ctx, button.x, button.y, button.w, button.h, 10);
    ctx.fillStyle = selected ? '#8a6d1f' : hovered ? '#1d425f' : 'rgba(16,34,52,0.95)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffe082' : 'rgba(140,190,230,0.5)';
    ctx.lineWidth = selected ? 2.5 : 1.5; ctx.stroke();
    text(ctx, button.label, button.x + button.w / 2, button.y + 15, 13.5, '#ffffff', 'center', 800);
    if (button.abilityKey) {
      const a = ABILITIES[button.abilityKey];
      text(ctx, a.kind === 'heal' ? `heal ${a.power} · rng ${a.range[0]}–${a.range[1]}` : a.power ? `${a.power} dmg · rng ${a.range[0]}–${a.range[1]} · ${a.hit}%` : 'self', button.x + button.w / 2, button.y + 33, 11.5, '#b9d2e4', 'center', 600);
    } else text(ctx, 'Space', button.x + button.w / 2, button.y + 33, 11.5, '#b9d2e4', 'center', 600);
  }
  if (view.moved) text(ctx, 'Moved ✓ — pick an ability (1–3) or Wait', BOARD_X + 360, 656, 11.5, '#ffe082', 'center', 700);
}

function drawFloaters(ctx, battle) {
  for (const f of battle.floaters) {
    const age = battle.time - f.born;
    if (age > 1.5) continue;
    const c = tileCenter(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - age / 1.5);
    ctx.font = `800 19px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    const yy = c.py - 34 - age * 34;
    ctx.strokeText(f.text, c.px, yy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, c.px, yy);
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, battle, view) {
  // A living backdrop: the first map, dimmed, behind the title.
  ctx.save(); ctx.globalAlpha = 0.5;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, battle, x, y);
  for (const u of battle.units) if (u.alive) drawUnit(ctx, battle, u);
  ctx.restore();
  ctx.fillStyle = 'rgba(6,12,22,0.55)'; ctx.fillRect(0, 0, W, H);
  text(ctx, '≈ TIDEGLASS TACTICS ≈', 640, 92, 58, '#eaf6ff', 'center', 900);
  text(ctx, 'Five lantern-keepers. Three drowned maps. One rust furnace to put out.', 640, 140, 19, '#ffe082', 'center', 700);
  wrap(ctx, 'Turn-based tactics on a 12×9 grid: every unit acts in speed order (the ribbon up top), ' +
    'blue tiles are movement with terrain costs, red tiles are weapon range, and the forecast ' +
    'tells you the hit chance and damage — and why — before you commit. Rout the enemy force to end each map.',
    290, 176, 700, 15, '#c7d8e6', 21);
  // Hero and enemy line-ups with names, so classes read at a glance.
  const heroes = battle.units.filter(u => u.side === 'player');
  const foes = [...new Map(battle.units.filter(u => u.side === 'enemy').map(u => [u.classKey, u])).values()];
  heroes.forEach((u, i) => {
    const x = 250 + i * 108;
    drawUnitShape(ctx, u, x, 292, 26, battle.time);
    text(ctx, u.cls, x, 332, 13, '#90caf9', 'center', 800);
    text(ctx, `SPD ${u.speed} · MOV ${u.move}`, x, 350, 11, '#a9c6da', 'center', 600);
  });
  text(ctx, 'VS', 800, 300, 22, '#ffe082', 'center', 900);
  foes.forEach((u, i) => {
    const x = 880 + i * 92;
    drawUnitShape(ctx, u, x, 292, 24, battle.time);
    text(ctx, u.cls.replace('Rust ', '').replace('Bilge ', ''), x, 332, 12, '#ffab91', 'center', 800);
  });
  for (const button of titleButtons()) {
    const hovered = view.mouse && view.mouse.x >= button.x && view.mouse.x <= button.x + button.w && view.mouse.y >= button.y && view.mouse.y <= button.y + button.h;
    rr(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fillStyle = hovered ? '#1d5a80' : 'rgba(16,44,68,0.96)'; ctx.fill();
    ctx.strokeStyle = '#7fc4e8'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '▶  ' + button.label, 640, button.y + 25, 18, '#ffffff', 'center', 800);
  }
  text(ctx, 'Mouse: click to move & target · Keyboard: arrows/WASD + Enter, 1–3 abilities, Space wait, H help, M mute', 640, 618, 14, '#9db9cc', 'center', 600);
  text(ctx, 'Press 1, 2 or 3 to start a mission', 640, 644, 13, '#ffe082', 'center', 700);
}

function drawEndScreen(ctx, battle, view) {
  ctx.fillStyle = 'rgba(5,10,18,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 150, 600, 500, 'rgba(13,24,40,0.97)');
  const won = view.screen !== 'defeat';
  text(ctx, view.screen === 'campaign' ? '🏆 THE TIDE IS LIT AGAIN' : won ? '★ VICTORY ★' : '☠ THE TIDE TAKES YOU', 640, 206, 38, won ? '#ffe082' : '#ef9a9a', 'center', 900);
  wrap(ctx, view.screen === 'campaign'
    ? 'The Forgeheart is cold, the lanterns are lit, and the valley drains by morning. Campaign complete!'
    : won ? `${battle.map.name} is yours. Every rust thing on the map is routed.`
    : 'Your squad has fallen. Reposition, use the woods and hills, and try the map again.',
    420, 248, 440, 15, '#c7d8e6', 21);
  const rows = [
    ['Rounds fought', battle.round],
    ['Enemies routed', battle.stats.kills],
    ['Damage dealt', battle.stats.dealt],
    ['Damage taken', battle.stats.taken],
    ['Healing done', battle.stats.heals],
    ['Heroes standing', `${livingSide(battle, 'player').length} / 5`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 322 + i * 30;
    text(ctx, label, 470, y, 15, '#a9c6da', 'left', 600);
    text(ctx, String(value), 810, y, 16, '#ffffff', 'right', 800);
  });
  for (const button of endButtons(battle, view.screen)) {
    const hovered = view.mouse && view.mouse.x >= button.x && view.mouse.x <= button.x + button.w && view.mouse.y >= button.y && view.mouse.y <= button.y + button.h;
    rr(ctx, button.x, button.y, button.w, button.h, 11);
    ctx.fillStyle = button.kind === 'next' || button.kind === 'again' ? (hovered ? '#2e7d32' : '#1b5e20') : hovered ? '#1d425f' : 'rgba(16,34,52,0.95)';
    ctx.fill(); ctx.strokeStyle = '#7fc4e8'; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2, 16, '#ffffff', 'center', 800);
  }
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(5,10,18,0.7)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 90, 700, 540, 'rgba(13,24,40,0.98)');
  text(ctx, 'HOW TO PLAY', 640, 128, 30, '#ffe082', 'center', 900);
  const lines = [
    'Turn order: units act one at a time, fastest first — watch the ribbon at the top.',
    'On your unit’s turn: move once (blue tiles, number = movement cost) and use one ability, in either order.',
    'Click an ability (or press 1–3), then click a red tile. Hovering a foe shows the forecast:',
    'hit chance, damage, and why — forest cover, high ground, armour, guarding.',
    'Terrain matters: woods give cover, hills extend range, ruins block sight,',
    'shrines heal, water drowns shoved enemies (+4 crash damage).',
    'Combos: Pin a charger with the Ranger, Surge the Lancer, Bloom clustered rust with the Sage,',
    'shove brutes into rivers with the Vanguard, keep everyone alive with the Medic.',
    'Win a map by routing every enemy. Lose if all five heroes fall. Three maps, then the Forgeheart.',
    '',
    'Keys: Arrows/WASD move cursor · Enter select/confirm · 1–3 ability · Space wait/end turn',
    'Esc cancel targeting · H help · M mute · R restart map',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 176 + i * 30, 15.5, '#d7e7f2', 'center', 600));
  text(ctx, 'Press H or click to close', 640, 592, 14, '#ffe082', 'center', 700);
}

export { forecast, key };
