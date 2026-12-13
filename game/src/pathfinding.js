// Movement and targeting geometry: Dijkstra move ranges with terrain costs,
// shortest paths for the hover preview, attack-range diamonds and line of sight.
import { COLS, ROWS } from './config.js';
import { terrainAt, unitAt } from './state.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile a unit can reach this turn, with the movement cost to enter it.
// Allies may be passed through but not stopped on; enemies block completely.
export function reachableTiles(battle, unit, movePoints) {
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = queue.shift();
    if (c > cost.get(key(x, y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = terrainAt(battle, nx, ny).move;
      if (step > 20) continue;
      const occupant = unitAt(battle, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const nc = c + step;
      if (nc > movePoints) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nc, nx, ny]);
      }
    }
  }
  // Tiles occupied by allies are walk-through only.
  for (const k of [...cost.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(battle, x, y);
    if (occupant && occupant !== unit) cost.delete(k);
  }
  return { cost, prev };
}

// The exact path a unit would walk to a reachable tile (for the dotted preview).
export function pathTo(reach, unit, tx, ty) {
  if (!reach.cost.has(key(tx, ty))) return null;
  const path = [];
  let k = key(tx, ty);
  while (k) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    if (x === unit.x && y === unit.y) break;
    k = reach.prev.get(k);
  }
  return path;
}

// Tiles an ability could target from where the unit stands (before line-of-sight filtering).
export function rangeTiles(battle, unit, ability) {
  const here = terrainAt(battle, unit.x, unit.y);
  const max = ability.range[1] + (ability.range[1] >= 3 ? (here.rangeBonus || 0) : 0);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = manhattan(unit.x, unit.y, x, y);
    if (d >= ability.range[0] && d <= max && hasLineOfSight(battle, unit.x, unit.y, x, y)) tiles.push({ x, y });
  }
  return tiles;
}

// Bresenham line; ruins block sight, units and trees do not.
export function hasLineOfSight(battle, ax, ay, bx, by) {
  let x = ax, y = ay;
  const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx - dy, guard = 0;
  while ((x !== bx || y !== by) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if ((x !== bx || y !== by) && terrainAt(battle, x, y).blocksSight) return false;
  }
  return true;
}

// Tiles caught by a plus-shaped blast centred on (cx, cy).
export function blastTiles(cx, cy) {
  return [{ x: cx, y: cy }, { x: cx + 1, y: cy }, { x: cx - 1, y: cy }, { x: cx, y: cy + 1 }, { x: cx, y: cy - 1 }]
    .filter(t => inBoard(t.x, t.y));
}

// Tiles a piercing line ability crosses when aimed at (tx, ty): straight lines only.
export function lineTiles(unit, tx, ty, length) {
  const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
  if ((dx !== 0 && dy !== 0) || (dx === 0 && dy === 0)) return [];
  const tiles = [];
  for (let i = 1; i <= length; i++) {
    const x = unit.x + dx * i, y = unit.y + dy * i;
    if (!inBoard(x, y)) break;
    tiles.push({ x, y });
  }
  return tiles;
}
