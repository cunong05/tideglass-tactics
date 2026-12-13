// Enemy AI: every rust unit scores every (move, ability, target) it could make —
// expected damage, kills, poison, cover and distance — then takes the best one.
// Wraiths hunt the softest hero; the Forgeheart prefers the densest blast.
import { ABILITIES } from './config.js';
import { livingSide, terrainAt, unitAt } from './state.js';
import { blastTiles, key, manhattan, reachableTiles } from './pathfinding.js';
import { effectiveMove, forecast, validTarget } from './combat.js';

function scorePlan(battle, unit, fromX, fromY, abilityKey, tx, ty) {
  const ability = ABILITIES[abilityKey];
  const ghost = { ...unit, x: fromX, y: fromY };
  let score = terrainAt(battle, fromX, fromY).cover * 0.08;
  if (ability.kind === 'aoe') {
    for (const tile of blastTiles(tx, ty)) {
      const victim = unitAt(battle, tile.x, tile.y);
      if (!victim || victim === unit) continue;
      const dmg = Math.max(1, ability.power - victim.armor);
      score += victim.side !== unit.side ? dmg * 2 + (dmg >= victim.hp ? 40 : 0) : -dmg * 3;
    }
    return score;
  }
  const target = unitAt(battle, tx, ty);
  if (!target) return -Infinity;
  const f = forecast(battle, ghost, abilityKey, target);
  score += (f.hit / 100) * f.damage * 2;
  if (f.damage >= target.hp) score += 45;
  if (ability.status === 'poison' && !target.status.poison) score += 7;
  if (unit.classKey === 'wraith') score += (30 - target.hp) * 0.25;
  if (target.side !== unit.side && target.hp <= 12) score += 6;
  return score;
}

// The best full turn for an enemy unit: where to walk, then what to do there.
export function planEnemyTurn(battle, unit) {
  const reach = reachableTiles(battle, unit, effectiveMove(unit));
  const heroes = livingSide(battle, 'player');
  let best = null;
  const consider = (plan) => { if (!best || plan.score > best.score) best = plan; };

  for (const tileKey of reach.cost.keys()) {
    const [x, y] = tileKey.split(',').map(Number);
    const nearest = Math.min(...heroes.map(h => manhattan(x, y, h.x, h.y)));
    // Walking closer is worth a little, so melee units actually engage.
    let base = -nearest * 1.6 + terrainAt(battle, x, y).cover * 0.06 - reach.cost.get(tileKey) * 0.15;
    consider({ moveTo: { x, y }, abilityKey: null, tx: null, ty: null, score: base });
    const ghostBattle = battle;
    const savedX = unit.x, savedY = unit.y;
    unit.x = x; unit.y = y;
    for (const abilityKey of unit.abilities) {
      const ability = ABILITIES[abilityKey];
      if (ability.kind === 'guard' || ability.kind === 'heal' || ability.kind === 'buff') continue;
      for (let ty = 0; ty < 9; ty++) for (let tx = 0; tx < 12; tx++) {
        if (!validTarget(ghostBattle, unit, abilityKey, tx, ty)) continue;
        const score = base + scorePlan(battle, unit, x, y, abilityKey, tx, ty);
        consider({ moveTo: { x, y }, abilityKey, tx, ty, score });
      }
    }
    unit.x = savedX; unit.y = savedY;
  }
  // Staying put and doing nothing is the floor.
  if (!best) best = { moveTo: { x: unit.x, y: unit.y }, abilityKey: null, tx: null, ty: null, score: 0 };
  best.pathKey = key(best.moveTo.x, best.moveTo.y);
  return best;
}
