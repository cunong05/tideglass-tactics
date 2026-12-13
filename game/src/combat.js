// Combat resolution: damage forecasts (hit chance, cover, elevation), applying
// abilities, status effects, knockback and death. The forecast the player sees
// before committing is computed by the same code that resolves the attack.
import { ABILITIES } from './config.js';
import { addFloater, logLine, terrainAt, unitAt } from './state.js';
import { blastTiles, hasLineOfSight, lineTiles, manhattan } from './pathfinding.js';
import { sfx } from './audio.js';

export function effectiveMove(unit) {
  let move = unit.move;
  if (unit.status.pinned) move -= 2;
  if (unit.status.surged) move += 3;
  return Math.max(1, move);
}

// Why a shot might miss, in words: cover, elevation and armour all feed the forecast.
export function forecast(battle, attacker, abilityKey, defender) {
  const ability = ABILITIES[abilityKey];
  const notes = [];
  let hit = ability.hit;
  const ground = terrainAt(battle, defender.x, defender.y);
  const ignoresCover = abilityKey === 'dive';
  if (ground.cover && !ignoresCover) { hit -= ground.cover; notes.push(`${ground.name} cover −${ground.cover}%`); }
  if (ignoresCover && ground.cover) notes.push('Gale Dive ignores cover');
  const high = terrainAt(battle, attacker.x, attacker.y);
  let power = ability.power + (attacker.status.surged ? 3 : 0);
  if (ability.range[1] >= 3 && high.dmgBonus) { power += high.dmgBonus; notes.push(`High ground +${high.dmgBonus} dmg`); }
  if (attacker.status.surged) notes.push('Surged +3 dmg');
  let damage = Math.max(1, power - defender.armor);
  if (defender.armor) notes.push(`Armour −${defender.armor}`);
  if (defender.status.guarding) { damage = Math.max(1, Math.floor(damage / 2)); notes.push('Guarding: half damage'); }
  hit = Math.max(5, Math.min(100, hit));
  return { hit, damage, notes, ability };
}

// Is this tile a legal target for the ability right now?
export function validTarget(battle, unit, abilityKey, tx, ty) {
  const ability = ABILITIES[abilityKey];
  const dist = manhattan(unit.x, unit.y, tx, ty);
  const high = terrainAt(battle, unit.x, unit.y);
  const max = ability.range[1] + (ability.range[1] >= 3 ? (high.rangeBonus || 0) : 0);
  if (ability.kind === 'guard') return tx === unit.x && ty === unit.y;
  if (dist < ability.range[0] || dist > max) return false;
  if (!hasLineOfSight(battle, unit.x, unit.y, tx, ty)) return false;
  const target = unitAt(battle, tx, ty);
  if (ability.kind === 'heal' || ability.kind === 'buff') return !!target && target.side === unit.side && target !== unit;
  if (ability.kind === 'aoe') return true;
  if (ability.kind === 'line') return lineTiles(unit, tx, ty, ability.range[1]).length > 0;
  return !!target && target.side !== unit.side;
}

function hurt(battle, attacker, defender, damage, label) {
  defender.hp -= damage;
  defender.flash = 1;
  battle.shake = Math.max(battle.shake, defender.boss ? 7 : 4);
  addFloater(battle, defender.x, defender.y, `−${damage}`, defender.side === 'player' ? '#ff8a80' : '#ffd54f');
  burst(battle, defender.x, defender.y, defender.side === 'player' ? '#ef5350' : '#ffb300', 12);
  if (attacker.side === 'player') battle.stats.dealt += damage; else battle.stats.taken += damage;
  logLine(battle, `${label} hits ${defender.name} for ${damage}.`);
  if (defender.hp <= 0 && defender.alive) {
    defender.alive = false;
    addFloater(battle, defender.x, defender.y, 'ROUTED!', '#ffffff');
    burst(battle, defender.x, defender.y, defender.color, 26);
    logLine(battle, `${defender.name} is routed!`);
    if (defender.side === 'enemy') battle.stats.kills++;
    sfx('die');
  }
}

export function burst(battle, gx, gy, color, count) {
  for (let i = 0; i < count; i++) {
    const a = battle.rng() * Math.PI * 2, v = 0.6 + battle.rng() * 2.2;
    battle.particles.push({ x: gx + 0.5, y: gy + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 0.7, color, size: 2 + battle.rng() * 3 });
  }
}

function strike(battle, attacker, abilityKey, defender) {
  const f = forecast(battle, attacker, abilityKey, defender);
  if (battle.rng() * 100 >= f.hit) {
    addFloater(battle, defender.x, defender.y, 'MISS', '#b0bec5');
    logLine(battle, `${attacker.name}'s ${f.ability.name} misses ${defender.name} (${f.hit}% — ${f.notes[0] || 'bad luck'}).`);
    sfx('miss');
    return false;
  }
  hurt(battle, attacker, defender, f.damage, `${attacker.name}'s ${f.ability.name}`);
  if (f.ability.status && defender.alive) {
    defender.status[f.ability.status] = true;
    addFloater(battle, defender.x, defender.y, f.ability.status.toUpperCase(), '#ce93d8');
  }
  return true;
}

// Resolve one ability use. Returns true when the action was spent.
export function useAbility(battle, unit, abilityKey, tx, ty) {
  const ability = ABILITIES[abilityKey];
  if (!validTarget(battle, unit, abilityKey, tx, ty)) return false;
  battle.projectiles.push({ x0: unit.x + 0.5, y0: unit.y + 0.5, x1: tx + 0.5, y1: ty + 0.5, t: 0, color: unit.color, kind: ability.kind });
  sfx(ability.kind === 'heal' || ability.kind === 'buff' ? 'heal' : ability.kind === 'aoe' ? 'boom' : 'hit');

  if (ability.kind === 'guard') {
    unit.status.guarding = true;
    addFloater(battle, unit.x, unit.y, 'GUARDING', '#90caf9');
    logLine(battle, `${unit.name} takes a Bulwark Stance.`);
  } else if (ability.kind === 'heal') {
    const target = unitAt(battle, tx, ty);
    const healed = Math.min(ability.power, target.maxHp - target.hp);
    target.hp += healed;
    battle.stats.heals += healed;
    addFloater(battle, tx, ty, `+${healed} HP`, '#81c784');
    burst(battle, tx, ty, '#66bb6a', 14);
    logLine(battle, `${unit.name} mends ${target.name} for ${healed} HP.`);
  } else if (ability.kind === 'buff') {
    const target = unitAt(battle, tx, ty);
    target.status.surged = true;
    addFloater(battle, tx, ty, 'SURGED +3', '#4fc3f7');
    logLine(battle, `${unit.name} blesses ${target.name} with the surge.`);
  } else if (ability.kind === 'aoe') {
    burst(battle, tx, ty, '#ff7043', 30);
    for (const tile of blastTiles(tx, ty)) {
      const victim = unitAt(battle, tile.x, tile.y);
      if (victim && victim !== unit) hurt(battle, unit, victim, Math.max(1, ability.power - victim.armor), `${unit.name}'s ${ability.name}`);
    }
    logLine(battle, `${unit.name}'s ${ability.name} blooms at (${tx + 1},${ty + 1}).`);
  } else if (ability.kind === 'line') {
    for (const tile of lineTiles(unit, tx, ty, ability.range[1])) {
      const victim = unitAt(battle, tile.x, tile.y);
      if (victim && victim.side !== unit.side) strike(battle, unit, abilityKey, victim);
    }
  } else if (ability.kind === 'push') {
    const target = unitAt(battle, tx, ty);
    const hit = strike(battle, unit, abilityKey, target);
    if (hit && target.alive) {
      const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
      const nx = tx + dx, ny = ty + dy;
      const ground = terrainAt(battle, nx, ny);
      if (nx < 0 || ny < 0 || nx > 11 || ny > 8 || ground.move > 20 || unitAt(battle, nx, ny)) {
        hurt(battle, unit, target, 4, 'The shove into ' + ground.name);
        addFloater(battle, tx, ty, 'CRASH +4', '#ffd54f');
      } else {
        target.x = nx; target.y = ny;
        logLine(battle, `${target.name} is shoved back!`);
      }
    }
  } else {
    strike(battle, unit, abilityKey, unitAt(battle, tx, ty));
  }
  return true;
}

// Start-of-turn effects: poison ticks, shrine healing, guard/pin/surge expiry.
export function beginTurnEffects(battle, unit) {
  if (unit.status.poison) {
    unit.hp -= 3;
    addFloater(battle, unit.x, unit.y, 'POISON −3', '#aed581');
    logLine(battle, `Poison bites ${unit.name} for 3.`);
    if (unit.hp <= 0) { unit.alive = false; logLine(battle, `${unit.name} succumbs to poison!`); }
  }
  const ground = terrainAt(battle, unit.x, unit.y);
  if (ground.heal && unit.alive && unit.hp < unit.maxHp) {
    const healed = Math.min(ground.heal, unit.maxHp - unit.hp);
    unit.hp += healed;
    addFloater(battle, unit.x, unit.y, `SHRINE +${healed}`, '#fff59d');
  }
  delete unit.status.guarding;
}
