// Tideglass Tactics — game controller: screens, turn flow, enemy turns,
// animation loop, and wiring input to combat. Start at the title, pick a
// mission, rout the rust force on each of the three maps to win the campaign.
import { ABILITIES } from './config.js';
import { activeUnit, banner, battleOutcome, initiativeOrder, logLine, makeBattle, unitAt } from './state.js';
import { key, pathTo, rangeTiles, reachableTiles, blastTiles } from './pathfinding.js';
import { beginTurnEffects, effectiveMove, forecast, useAbility, validTarget } from './combat.js';
import { planEnemyTurn } from './ai.js';
import { abilityButtons, drawScene, endButtons, endTurnButton, titleButtons } from './render.js';
import { attachInput } from './input.js';
import { initAudio, isMuted, sfx, toggleMute } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

const game = {
  screen: 'title',
  battle: makeBattle(0, seed),
  moved: false,
  hover: null,
  mouse: null,
  help: false,
  view: {},
  enemyAt: 0,
  pendingAbility: null,
  pendingEndAt: 0,

  startMission(mapIndex, missionSeed = seed) {
    this.battle = makeBattle(mapIndex, missionSeed);
    this.screen = 'battle';
    this.moved = false;
    this.hover = null;
    this.pendingAbility = null;
    this.pendingEndAt = 0;
    banner(this.battle, this.battle.map.name);
    this.beginTurn();
    this.refreshView();
  },

  // Start the active unit's turn: status effects, then player input or the enemy AI.
  beginTurn() {
    const battle = this.battle;
    let unit = activeUnit(battle);
    while (unit && !unit.alive) { battle.turnIndex++; unit = activeUnit(battle); }
    if (!unit) { this.nextRound(); return; }
    beginTurnEffects(battle, unit);
    if (this.checkOutcome()) return;
    if (!unit.alive) { this.advanceTurn(); return; }
    this.moved = false;
    battle.selectedAbility = null;
    battle.cursor = { x: unit.x, y: unit.y };
    if (unit.side === 'player') {
      battle.phase = 'player';
      banner(battle, `${unit.name} — your move`);
      sfx('turn');
    } else {
      battle.phase = 'enemy';
      this.enemyAt = battle.time + 0.85;
    }
    this.refreshView();
  },

  nextRound() {
    const battle = this.battle;
    battle.round++;
    battle.order = initiativeOrder(battle.units);
    battle.turnIndex = 0;
    for (const u of battle.units) { delete u.status.pinned; delete u.status.surged; }
    banner(battle, `Round ${battle.round}`);
    logLine(battle, `— Round ${battle.round} —`);
    this.beginTurn();
  },

  advanceTurn() {
    if (this.checkOutcome()) return;
    this.battle.turnIndex++;
    if (this.battle.turnIndex >= this.battle.order.length) this.nextRound();
    else this.beginTurn();
  },

  checkOutcome() {
    const outcome = battleOutcome(this.battle);
    if (!outcome) return false;
    this.battle.phase = 'over';
    if (outcome === 'victory') {
      this.screen = this.battle.mapIndex >= 2 ? 'campaign' : 'victory';
      sfx('win');
    } else {
      this.screen = 'defeat';
      sfx('lose');
    }
    this.refreshView();
    return true;
  },

  // Enemy turn: plan with the AI, walk there, then strike after a beat so it reads clearly.
  runEnemyTurn() {
    const battle = this.battle;
    const unit = activeUnit(battle);
    if (!unit || !unit.alive) { this.advanceTurn(); return; }
    const plan = planEnemyTurn(battle, unit);
    if (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y) {
      unit.x = plan.moveTo.x; unit.y = plan.moveTo.y;
      sfx('move');
    }
    if (plan.abilityKey) {
      this.pendingAbility = { unit, abilityKey: plan.abilityKey, tx: plan.tx, ty: plan.ty, at: battle.time + 0.6 };
    } else {
      logLine(battle, `${unit.name} advances.`);
      this.pendingEndAt = battle.time + 0.55;
    }
    this.refreshView();
  },

  selectAbility(abilityKey) {
    const battle = this.battle;
    const unit = activeUnit(battle);
    if (battle.phase !== 'player' || !unit) return;
    initAudio();
    if (ABILITIES[abilityKey].kind === 'guard') {
      useAbility(battle, unit, abilityKey, unit.x, unit.y);
      this.pendingEndAt = battle.time + 0.6;
      battle.phase = 'anim';
      this.refreshView();
      return;
    }
    battle.selectedAbility = battle.selectedAbility === abilityKey ? null : abilityKey;
    sfx('select');
    this.refreshView();
  },

  onTileClick(tile) {
    initAudio();
    if (this.help) { this.help = false; return; }
    const battle = this.battle;
    if (this.screen !== 'battle' || battle.phase !== 'player') return;
    const unit = activeUnit(battle);
    battle.cursor = { ...tile };

    // Targeting an ability: a legal target spends the action.
    if (battle.selectedAbility && validTarget(battle, unit, battle.selectedAbility, tile.x, tile.y)) {
      useAbility(battle, unit, battle.selectedAbility, tile.x, tile.y);
      battle.selectedAbility = null;
      battle.phase = 'anim';
      this.pendingEndAt = battle.time + 0.75;
      this.refreshView();
      return;
    }
    // Clicking a foe/ally with no ability chosen picks the first ability that reaches them.
    const clicked = unitAt(battle, tile.x, tile.y);
    if (clicked && clicked !== unit) {
      const usable = unit.abilities.find(k => validTarget(battle, unit, k, tile.x, tile.y));
      if (usable) { battle.selectedAbility = usable; sfx('select'); this.refreshView(); return; }
    }
    // Movement: click a blue tile.
    if (!this.moved) {
      const reach = reachableTiles(battle, unit, effectiveMove(unit));
      if (reach.cost.has(key(tile.x, tile.y)) && (tile.x !== unit.x || tile.y !== unit.y)) {
        unit.x = tile.x; unit.y = tile.y;
        this.moved = true;
        sfx('move');
        logLine(battle, `${unit.name} moves to (${tile.x + 1},${tile.y + 1}).`);
        this.refreshView();
        return;
      }
    }
    battle.selectedAbility = null;
    this.refreshView();
  },

  onHover(point, tile) {
    this.mouse = point;
    this.hover = tile;
    if (tile) this.battle.cursor = { ...tile };
    this.refreshView();
  },

  buttonsAt(point) {
    const lists = this.screen === 'title' ? titleButtons()
      : this.screen === 'battle' ? [...abilityButtons(this.battle), endTurnButton(this.battle)].filter(Boolean)
      : endButtons(this.battle, this.screen);
    return lists.find(b => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) || null;
  },

  onButton(button) {
    initAudio();
    if (this.help) { this.help = false; return; }
    if (button.kind === 'mission') this.startMission(button.mapIndex);
    else if (button.kind === 'ability') this.selectAbility(button.abilityKey);
    else if (button.kind === 'end') this.endPlayerTurn();
    else if (button.kind === 'next') this.startMission(this.battle.mapIndex + 1);
    else if (button.kind === 'again') this.startMission(0);
    else if (button.kind === 'retry') this.startMission(this.battle.mapIndex);
    else if (button.kind === 'title') { this.screen = 'title'; this.battle = makeBattle(0, seed); this.refreshView(); }
  },

  onOutsideClick() { if (this.help) this.help = false; },

  endPlayerTurn() {
    const battle = this.battle;
    if (this.screen !== 'battle' || battle.phase !== 'player') return;
    const unit = activeUnit(battle);
    logLine(battle, `${unit.name} waits.`);
    battle.selectedAbility = null;
    this.advanceTurn();
  },

  onKey(k) {
    initAudio();
    const battle = this.battle;
    if (k === 'h') { this.help = !this.help; return; }
    if (k === 'm') { toggleMute(); this.refreshView(); return; }
    if (this.help) { if (k === 'Escape' || k === 'Enter') this.help = false; return; }
    if (this.screen === 'title') {
      if (['1', '2', '3'].includes(k)) this.startMission(Number(k) - 1);
      return;
    }
    if (this.screen !== 'battle') {
      if (k === 'Enter') {
        const first = endButtons(battle, this.screen)[0];
        if (first) this.onButton(first);
      }
      return;
    }
    if (k === 'r') { this.startMission(battle.mapIndex); return; }
    if (battle.phase !== 'player') return;
    const unit = activeUnit(battle);
    const dirs = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
    if (dirs[k]) {
      battle.cursor.x = Math.max(0, Math.min(11, battle.cursor.x + dirs[k][0]));
      battle.cursor.y = Math.max(0, Math.min(8, battle.cursor.y + dirs[k][1]));
      this.hover = { ...battle.cursor };
      this.refreshView();
    } else if (k === 'Enter') this.onTileClick({ ...battle.cursor });
    else if (['1', '2', '3'].includes(k)) {
      const abilityKey = unit.abilities[Number(k) - 1];
      if (abilityKey) this.selectAbility(abilityKey);
    } else if (k === 'Tab') {
      const i = unit.abilities.indexOf(battle.selectedAbility);
      this.selectAbility(unit.abilities[(i + 1) % unit.abilities.length]);
    } else if (k === 'Space') this.endPlayerTurn();
    else if (k === 'Escape') { battle.selectedAbility = null; this.refreshView(); }
  },

  // Everything render.js needs for this frame: ranges, path, forecast, hover.
  refreshView() {
    const battle = this.battle;
    const unit = activeUnit(battle);
    const view = {
      screen: this.screen, hover: this.hover, mouse: this.mouse,
      help: this.help, moved: this.moved, muted: isMuted(),
      reach: null, path: null, abilityTiles: null, blastTiles: null,
      forecast: null, hoverUnit: this.hover ? unitAt(battle, this.hover.x, this.hover.y) : null,
    };
    if (this.screen === 'battle' && battle.phase === 'player' && unit) {
      if (!this.moved) view.reach = reachableTiles(battle, unit, effectiveMove(unit));
      if (battle.selectedAbility) {
        const ability = ABILITIES[battle.selectedAbility];
        view.abilityTiles = rangeTiles(battle, unit, ability)
          .filter(t => ability.kind === 'aoe' || ability.kind === 'line' || validTarget(battle, unit, battle.selectedAbility, t.x, t.y));
        if (ability.kind === 'aoe' && this.hover && validTarget(battle, unit, battle.selectedAbility, this.hover.x, this.hover.y))
          view.blastTiles = blastTiles(this.hover.x, this.hover.y);
        if (this.hover && view.hoverUnit && view.hoverUnit.side !== unit.side &&
            validTarget(battle, unit, battle.selectedAbility, this.hover.x, this.hover.y) &&
            ability.kind !== 'aoe') {
          view.forecast = { ...forecast(battle, unit, battle.selectedAbility, view.hoverUnit), target: view.hoverUnit };
        }
      } else if (view.reach && this.hover) {
        view.path = pathTo(view.reach, unit, this.hover.x, this.hover.y);
      }
    }
    this.view = view;
  },
};

attachInput(canvas, game);
if (params.get('shot')) applyShot(game, params.get('shot'), seed);
else game.refreshView();
window.__tideglass = game;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const battle = game.battle;
  battle.time += dt;
  battle.shake = Math.max(0, battle.shake - dt * 22);
  battle.floaters = battle.floaters.filter(f => battle.time - f.born < 1.6);
  for (const p of battle.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; p.life -= dt; }
  battle.particles = battle.particles.filter(p => p.life > 0);
  for (const p of battle.projectiles) p.t += dt * 2.4;
  battle.projectiles = battle.projectiles.filter(p => p.t < 1);
  for (const u of battle.units) {
    u.drawX += (u.x - u.drawX) * Math.min(1, dt * 7);
    u.drawY += (u.y - u.drawY) * Math.min(1, dt * 7);
    u.flash = Math.max(0, u.flash - dt * 3);
  }
  if (game.screen === 'battle' && battle.phase === 'enemy' && battle.time >= game.enemyAt && !game.pendingAbility && !game.pendingEndAt)
    game.runEnemyTurn();
  if (game.pendingAbility && battle.time >= game.pendingAbility.at) {
    const p = game.pendingAbility;
    game.pendingAbility = null;
    if (p.unit.alive) useAbility(battle, p.unit, p.abilityKey, p.tx, p.ty);
    game.pendingEndAt = battle.time + 0.7;
    game.refreshView();
  }
  if (game.pendingEndAt && battle.time >= game.pendingEndAt) {
    game.pendingEndAt = 0;
    game.advanceTurn();
  }
  drawScene(ctx, battle, game.view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
