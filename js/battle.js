import { byId } from './data.js';
import { active, canSwitchTo, damage, fighter, legalMoves, living, moveEffectiveness } from './combat-rules.js';
import { chooseAiAction, difficultyNames, chooseReplacement } from './ai.js';

// Match each slot by total base stats and diversify the opposing party.
// The roster is reproducible and independent of difficulty.
const roster = [19, 16, 29, 43, 54, 60, 25, 27, 21, 37, 66, 74, 81, 92, 77,
  79, 84, 98, 109, 120, 133, 170, 179, 194, 215, 228, 231, 252, 280, 304, 355,
  42, 55, 62, 67, 78, 82, 87, 94, 103, 110, 121, 127, 130, 131, 135, 143, 149,
  160, 181, 208, 212, 229, 248, 254, 260, 282, 306, 330, 350, 373, 376, 445];
const total = p => Object.values(p.stats).reduce((sum, n) => sum + n, 0);
export function opponentsFor(team) {
  const candidates = roster.map(id => byId.get(id)).filter(Boolean);
  const squad = [];
  for (const member of team) {
    const score = p => Math.abs(total(p) - total(member)) +
      (squad.some(other => other.types[0] === p.types[0]) ? 60 : 0) +
      (team.some(other => other.id === p.id) ? 22 : 0);
    const choices = candidates.filter(p => !squad.includes(p));
    choices.sort((a, b) => score(a) - score(b) || a.id - b.id);
    squad.push(choices[0]);
  }
  return squad;
}

export function startBattle(team, difficulty, opponents = opponentsFor(team)) {
  if (!team.length || !opponents.length || !Object.hasOwn(difficultyNames, difficulty)) throw Error('Combat invalide');
  const side = members => ({team: members.map(fighter), index: 0});
  return {
    player: side(team), ai: side(opponents), difficulty, turn: 1, phase: 'action',
    winner: null, lastSwitch: -Infinity, history: []
  };
}

// A later attack can change the same fighter again. Keep the HP at this exact
// point in the turn for the journal and the arena replay.
export function fieldState(side) {
  const {species, hp, maxHp} = active(side);
  return {species, hp, maxHp, remaining: living(side).length, total: side.team.length};
}

function sendOut(game, side, index, events) {
  game[side].index = index;
  events.push({kind: 'switch', side, fighter: fieldState(game[side])});
}

function attack(game, {side, target, action}, events, random) {
  const attacker = active(game[side]);
  const defender = active(game[target]);
  if (!attacker.hp || !defender.hp) return;
  const move = legalMoves(attacker).find(move => move.id === action.id);
  if (!move.fallback) attacker.pp[move.id]--;

  const factor = moveEffectiveness(move, defender.species.types);
  let outcome = 'hit';
  if (factor === 0) outcome = 'immune';
  else if (move.accuracy < 100 && random() * 100 >= move.accuracy) outcome = 'miss';

  const lost = outcome === 'hit' ? Math.min(defender.hp, damage(attacker, move, defender)) : 0;
  defender.hp -= lost;
  events.push({
    kind: 'attack', side, target, attacker: attacker.species, move, outcome, factor, lost,
    fighter: fieldState(game[target])
  });

  if (move.fallback) {
    const recoil = Math.min(attacker.hp, Math.max(1, Math.floor(attacker.maxHp / 4)));
    attacker.hp -= recoil;
    events.push({kind: 'recoil', side, lost: recoil, fighter: fieldState(game[side])});
  }
}

function settle(game, events) {
  const players = living(game.player);
  const enemies = living(game.ai);
  if (!players.length || !enemies.length) {
    game.phase = 'end';
    game.winner = players.length ? 'player' : enemies.length ? 'ai' : 'draw';
  } else {
    if (!active(game.ai).hp) {
      const replacement = chooseReplacement(game);
      sendOut(game, 'ai', game.ai.team.indexOf(replacement), events);
    }
    game.phase = active(game.player).hp ? 'action' : 'replace';
  }
}

export function playTurn(game, playerAction, random = Math.random) {
  if (game.phase === 'end') return false;
  const events = [];
  const isSwitch = playerAction.kind === 'switch';
  if (isSwitch && !canSwitchTo(game.player, playerAction.index)) return false;
  if (game.phase === 'replace') {
    if (!isSwitch) return false;
    sendOut(game, 'player', playerAction.index, events);
    game.phase = 'action';
    game.history.push({turn: null, events});
    return true;
  }
  if (!isSwitch && (playerAction.kind !== 'move' ||
      !legalMoves(active(game.player)).some(move => move.id === playerAction.id))) return false;

  // Both orders are chosen against the same field, before any switches or hits.
  const orders = [
    {side: 'player', target: 'ai', action: playerAction},
    {side: 'ai', target: 'player', action: chooseAiAction(game, random)}
  ];
  for (const {side, action} of orders.filter(order => order.action.kind === 'switch')) {
    sendOut(game, side, action.index, events);
    if (side === 'ai') game.lastSwitch = game.turn;
  }
  const attacks = orders.filter(order => order.action.kind === 'move');
  if (attacks.length === 2) {
    const pace = active(game.player).species.stats.speed - active(game.ai).species.stats.speed;
    if (pace < 0 || (pace === 0 && random() < 0.5)) attacks.reverse();
  }
  for (const order of attacks) attack(game, order, events, random);
  settle(game, events);
  game.history.push({turn: game.turn, events});
  game.turn++;
  return true;
}
