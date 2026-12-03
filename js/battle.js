import { byId } from './data.js';
import { active, damage, fighter, legalMoves, living, matchup } from './combat-rules.js';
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
  return {player: side(team), ai: side(opponents), difficulty, turn: 1, phase: 'action', winner: null,
    lastSwitch: -Infinity, log: [`Le duel commence ! ${team[0].fr} affronte ${opponents[0].fr}.`], lastEvents: []};
}

function canSwitch(side, index) {
  return Number.isInteger(index) && index !== side.index && side.team[index]?.hp > 0;
}

function attack(side, other, action, events) {
  const actor = active(side);
  const target = active(other);
  if (!actor.hp || !target.hp) return;
  const move = legalMoves(actor).find(m => m.id === action.id);
  if (!move) return;
  if (!move.fallback) actor.pp[move.id]--;
  const factor = matchup(move, target.species);
  const lost = Math.min(target.hp, damage(actor, move, target));
  target.hp -= lost;
  let effect = '';
  if (factor === 0) effect = ' Aucun effet.';
  else if (factor > 1) effect = ' Super efficace !';
  else if (factor < 1) effect = ' Peu efficace.';
  events.push(`${actor.species.fr} utilise ${move.name} sur ${target.species.fr} (${lost ? '−' + lost : '0'} PV).${effect}`);
  if (!target.hp) events.push(`${target.species.fr} est K.O. !`);
  if (move.fallback) {
    actor.hp = Math.max(0, actor.hp - Math.max(1, Math.floor(actor.maxHp / 4)));
    events.push(`${actor.species.fr} subit le recul de Lutte.${actor.hp ? '' : ' K.O. !'}`);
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
      game.ai.index = game.ai.team.indexOf(replacement);
      events.push(`L’adversaire envoie ${replacement.species.fr}.`);
    }
    game.phase = active(game.player).hp ? 'action' : 'replace';
  }
}

export function playTurn(game, playerAction, random = Math.random) {
  if (game.phase === 'end') return false;
  const isSwitch = playerAction.kind === 'switch';
  if (isSwitch && !canSwitch(game.player, playerAction.index)) return false;
  if (game.phase === 'replace') {
    if (!isSwitch) return false;
    game.player.index = playerAction.index;
    game.phase = 'action';
    game.lastEvents = [`À toi, ${active(game.player).species.fr} !`];
    game.log.push(...game.lastEvents);
    return true;
  }
  if (!isSwitch && (playerAction.kind !== 'move' ||
      !legalMoves(active(game.player)).some(m => m.id === playerAction.id))) return false;
  const aiAction = chooseAiAction(game, random); // Decide against the visible field before resolving either action.
  const events = [];
  const actors = [
    {side: game.player, other: game.ai, action: playerAction, label: 'Vous envoyez'},
    {side: game.ai, other: game.player, action: aiAction, label: 'L’adversaire envoie'}
  ];
  for (const {side, action, label} of actors.filter(a => a.action.kind === 'switch')) {
    side.index = action.index;
    if (side === game.ai) game.lastSwitch = game.turn;
    events.push(`${label} ${active(side).species.fr}.`);
  }
  const attacks = actors.filter(a => a.action.kind === 'move');
  if (attacks.length === 2) {
    const pace = active(game.player).species.stats.speed - active(game.ai).species.stats.speed;
    if (pace < 0 || (pace === 0 && random() < 0.5)) attacks.reverse();
  }
  for (const {side, other, action} of attacks) attack(side, other, action, events);
  settle(game, events);
  game.lastEvents = events;
  game.log.push(`Tour ${game.turn} · ${events.join(' ')}`);
  game.turn++;
  return true;
}
