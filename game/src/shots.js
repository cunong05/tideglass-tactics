// Screenshot scenes (?shot=cover|blast|boss|victory&seed=1): each one puts the real
// game into a genuine mid-battle state — real units, real ranges, real forecasts —
// so the screenshots in screenshots/ are honest renders of this code.
import { logLine } from './state.js';

function place(battle, classKey, x, y, hp) {
  const unit = battle.units.find(u => u.classKey === classKey && u.alive && !u._placed);
  if (!unit) return null;
  unit._placed = true;
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp) unit.hp = hp;
  return unit;
}

function activate(game, unit, abilityKey, hover, moved = false) {
  const battle = game.battle;
  battle.turnIndex = battle.order.indexOf(unit);
  battle.phase = 'player';
  battle.message = '';
  battle.selectedAbility = abilityKey;
  game.screen = 'battle';
  game.moved = moved;
  game.hover = hover;
  battle.cursor = { ...hover };
  game.refreshView();
}

export function applyShot(game, name, seed = 1) {
  if (name === 'blast') {
    game.startMission(1, seed);
    const b = game.battle;
    b.round = 3;
    place(b, 'vanguard', 5, 4, 26); place(b, 'ranger', 4, 2, 24); place(b, 'sage', 5, 6, 22);
    place(b, 'medic', 3, 5, 25); place(b, 'lancer', 6, 7, 19);
    place(b, 'husk', 8, 5, 20); place(b, 'spitter', 9, 4, 17); place(b, 'brute', 8, 6, 31);
    place(b, 'husk', 7, 7, 12); place(b, 'wraith', 10, 3, 19); place(b, 'spitter', 10, 8, 17);
    logLine(b, 'Fen\'s Pinning Volley pins the Salt Wraith (85%).');
    logLine(b, 'The Forge Brute slams Mira for 6 — guarding halved it.');
    const sage = b.units.find(u => u.classKey === 'sage');
    activate(game, sage, 'fireball', { x: 8, y: 5 });
    return;
  }
  if (name === 'boss') {
    game.startMission(2, seed);
    const b = game.battle;
    b.round = 5;
    place(b, 'vanguard', 7, 4, 21); place(b, 'ranger', 4, 2, 18); place(b, 'sage', 4, 6, 22);
    place(b, 'medic', 5, 7, 25); place(b, 'lancer', 6, 4, 27);
    place(b, 'forgeheart', 9, 4, 41); place(b, 'brute', 8, 2, 28); place(b, 'spitter', 11, 1, 17);
    place(b, 'spitter', 11, 7, 9); place(b, 'wraith', 8, 6, 19); place(b, 'husk', 8, 3, 14); place(b, 'husk', 9, 6, 20);
    logLine(b, 'Sable mends Mira for 11 HP.');
    logLine(b, 'The Forgeheart\'s Bellows Blast blooms — Odile dodges the worst.');
    const lancer = b.units.find(u => u.classKey === 'lancer');
    lancer.status.surged = true;
    activate(game, lancer, 'lance', { x: 9, y: 4 }, true);
    return;
  }
  if (name === 'victory') {
    game.startMission(2, seed);
    const b = game.battle;
    b.round = 7;
    place(b, 'vanguard', 8, 4, 14); place(b, 'ranger', 6, 2, 18); place(b, 'sage', 6, 6, 9);
    place(b, 'medic', 7, 7, 25); place(b, 'lancer', 9, 5, 11);
    for (const u of b.units.filter(u => u.side === 'enemy')) { u.alive = false; u.hp = 0; }
    b.stats = { dealt: 214, taken: 96, kills: 7, heals: 33 };
    b.phase = 'over';
    b.message = '';
    game.screen = 'campaign';
    game.refreshView();
    return;
  }
  // cover (default): Mission 1 at the bridge, Ranger on the hill with a forecast up.
  game.startMission(0, seed);
  const b = game.battle;
  b.round = 2;
  place(b, 'vanguard', 6, 3, 29); place(b, 'ranger', 10, 0, 24); place(b, 'sage', 4, 6, 22);
  place(b, 'medic', 3, 7, 25); place(b, 'lancer', 5, 5, 27);
  place(b, 'husk', 8, 3, 15); place(b, 'husk', 8, 5, 20); place(b, 'spitter', 11, 2, 17);
  place(b, 'husk', 10, 4, 20); place(b, 'wraith', 9, 7, 13);
  logLine(b, 'Mira shoves a Rust Husk toward the river — CRASH +4.');
  logLine(b, 'Ivo\'s Sky Lance pierces two husks for 8 and 7.');
  const ranger = b.units.find(u => u.classKey === 'ranger');
  activate(game, ranger, 'longbow', { x: 11, y: 2 });
}
