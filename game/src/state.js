// Game state: building a battle from a map, the initiative turn order, and win/lose checks.
import { CLASSES, MAPS, TERRAIN } from './config.js';

let nextId = 1;

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function makeUnit(classKey, x, y) {
  const c = CLASSES[classKey];
  return {
    id: nextId++, classKey, name: c.title, cls: c.name, side: c.side,
    x, y, drawX: x, drawY: y, hp: c.hp, maxHp: c.hp, move: c.move, speed: c.speed,
    armor: c.armor, color: c.color, dark: c.dark, shape: c.shape, boss: !!c.boss,
    abilities: c.abilities.slice(), status: {}, acted: false, alive: true, flash: 0, bob: Math.random() * 6.28,
  };
}

// A battle: terrain grid, both forces, initiative order (fastest first, heroes win ties),
// round counter, combat log and floating combat text.
export function makeBattle(mapIndex, seed = 1) {
  const map = MAPS[mapIndex];
  const units = [
    ...map.player.map(([k, x, y]) => makeUnit(k, x, y)),
    ...map.enemy.map(([k, x, y]) => makeUnit(k, x, y)),
  ];
  const battle = {
    mapIndex, map, units, round: 1, turnIndex: 0, phase: 'title',
    rng: makeRng(seed), log: [], floaters: [], particles: [], projectiles: [],
    selectedAbility: null, cursor: { x: 1, y: 4 }, hover: null, shake: 0, time: 0,
    stats: { dealt: 0, taken: 0, kills: 0, heals: 0 }, message: '', messageUntil: 0,
  };
  battle.order = initiativeOrder(units);
  logLine(battle, `${map.name} — ${map.objective}`);
  return battle;
}

// Turn order: every living unit once per round, by speed. Shown as the ribbon across the top.
export function initiativeOrder(units) {
  return units.filter(u => u.alive)
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
}

export function activeUnit(battle) {
  return battle.order[battle.turnIndex] || null;
}

export function terrainAt(battle, x, y) {
  const ch = battle.map.rows[y]?.[x] ?? '.';
  return TERRAIN[ch] || TERRAIN['.'];
}

export function terrainChar(battle, x, y) {
  return battle.map.rows[y]?.[x] ?? '.';
}

export function unitAt(battle, x, y) {
  return battle.units.find(u => u.alive && u.x === x && u.y === y) || null;
}

export function livingSide(battle, side) {
  return battle.units.filter(u => u.alive && u.side === side);
}

export function logLine(battle, text) {
  battle.log.unshift(text);
  if (battle.log.length > 9) battle.log.pop();
}

export function addFloater(battle, x, y, text, color = '#fff') {
  battle.floaters.push({ x, y, text, color, born: battle.time });
}

export function banner(battle, text) {
  battle.message = text;
  battle.messageUntil = battle.time + 1.6;
}

// Returns 'victory', 'defeat' or null. A map ends the moment one force is wiped out.
export function battleOutcome(battle) {
  if (livingSide(battle, 'enemy').length === 0) return 'victory';
  if (livingSide(battle, 'player').length === 0) return 'defeat';
  return null;
}
