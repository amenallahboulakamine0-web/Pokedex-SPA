import { active, damage, legalMoves, living, matchup } from './combat-rules.js';

export const difficultyNames = {easy: 'Facile', normal: 'Normal', hard: 'Difficile'};
const pick = (items, random) => items[Math.floor(random() * items.length)];
const attackWith = move => ({kind: 'move', id: move.id});

function strongestMove(attacker, defender) {
  return legalMoves(attacker).reduce((best, move) =>
    damage(attacker, move, defender) > damage(attacker, best, defender) ? move : best);
}

function strongestHit(attacker, defender) {
  return damage(attacker, strongestMove(attacker, defender), defender);
}

// Compare the fraction of HP each side could lose. A switch gives up this
// turn's attack, so only the current fighter gets credit for a faster knockout.
function positionScore(fighter, opponent, switching) {
  const incoming = strongestHit(opponent, fighter);
  const outgoing = strongestHit(fighter, opponent);
  const faster = fighter.species.stats.speed > opponent.species.stats.speed;
  const immediateKnockout = !switching && faster && outgoing >= opponent.hp;

  const pressure = Math.min(1, outgoing / opponent.hp);
  const danger = Math.min(1.5, incoming / fighter.hp);
  let score = pressure * 1.25 - danger;
  if (immediateKnockout) score += 1.8;
  else if (incoming >= fighter.hp) score -= 0.9;
  return score;
}

function usefulSwitch(game, opponent) {
  // Avoid repeatedly trading places between two nearly equivalent choices.
  if (game.turn - game.lastSwitch <= 2) return null;
  const current = active(game.ai);
  let bestScore = positionScore(current, opponent, false) + 0.45;
  let bestIndex = null;
  for (const [index, candidate] of game.ai.team.entries()) {
    if (candidate === current || !candidate.hp) continue;
    if (strongestHit(opponent, candidate) >= candidate.hp) continue;
    const score = positionScore(candidate, opponent, true);
    if (score > bestScore) {
      bestIndex = index;
      bestScore = score;
    }
  }
  return bestIndex;
}

export function chooseAiAction(game, random = Math.random) {
  const self = active(game.ai);
  const opponent = active(game.player);
  const options = legalMoves(self);
  if (game.difficulty === 'easy') return attackWith(pick(options, random));
  if (game.difficulty === 'normal') {
    const bestFactor = Math.max(...options.map(move => matchup(move, opponent.species)));
    const bestMoves = options.filter(move => matchup(move, opponent.species) === bestFactor);
    return attackWith(pick(bestMoves, random));
  }
  const index = usefulSwitch(game, opponent);
  if (index !== null) return {kind: 'switch', index};
  return attackWith(strongestMove(self, opponent));
}

export function chooseReplacement(game) {
  const reserves = living(game.ai);
  if (game.difficulty !== 'hard') return reserves[0];
  const opponent = active(game.player).hp ? active(game.player) : living(game.player)[0];
  return reserves.reduce((best, candidate) =>
    positionScore(candidate, opponent, true) > positionScore(best, opponent, true) ? candidate : best);
}
