import { active, canSwitchTo, damage, legalMoves, living, moveEffectiveness } from './combat-rules.js';

export const difficultyNames = {easy: 'Facile', normal: 'Normal', hard: 'Difficile'};
const pick = (items, random) => items[Math.floor(random() * items.length)];
const attackWith = move => ({kind: 'move', id: move.id});

function strongestAttack(attacker, defender) {
  let best = null;
  for (const move of legalMoves(attacker)) {
    const expectedDamage = damage(attacker, move, defender) * move.accuracy / 100;
    if (!best || expectedDamage > best.damage) best = {move, damage: expectedDamage};
  }
  return best;
}

// Compare the fraction of HP each side could lose. A switch gives up this
// turn's attack, so only the current fighter gets credit for a faster knockout.
function evaluatePosition(fighter, opponent, switching) {
  const incoming = strongestAttack(opponent, fighter).damage;
  const outgoing = strongestAttack(fighter, opponent).damage;
  const faster = fighter.species.stats.speed > opponent.species.stats.speed;
  const immediateKnockout = !switching && faster && outgoing >= opponent.hp;

  const pressure = Math.min(1, outgoing / opponent.hp);
  const danger = Math.min(1.5, incoming / fighter.hp);
  let score = pressure * 1.25 - danger;
  if (immediateKnockout) score += 1.8;
  else if (incoming >= fighter.hp) score -= 0.9;
  return {score, survivesHit: incoming < fighter.hp};
}

function usefulSwitch(game, opponent) {
  // Avoid repeatedly trading places between two nearly equivalent choices.
  if (game.turn - game.lastSwitch <= 2) return null;
  const current = active(game.ai);
  let bestScore = evaluatePosition(current, opponent, false).score + 0.45;
  let bestIndex = null;
  for (const [index, candidate] of game.ai.team.entries()) {
    if (!canSwitchTo(game.ai, index)) continue;
    const position = evaluatePosition(candidate, opponent, true);
    if (position.survivesHit && position.score > bestScore) {
      bestIndex = index;
      bestScore = position.score;
    }
  }
  return bestIndex;
}

export function chooseAiAction(game, random = Math.random) {
  const self = active(game.ai);
  const opponent = active(game.player);
  if (game.difficulty === 'easy') return attackWith(pick(legalMoves(self), random));
  if (game.difficulty === 'normal') {
    const options = legalMoves(self);
    const effectivenessAgainstOpponent = move => moveEffectiveness(move, opponent.species.types);
    const bestFactor = Math.max(...options.map(effectivenessAgainstOpponent));
    const bestMoves = options.filter(move => effectivenessAgainstOpponent(move) === bestFactor);
    return attackWith(pick(bestMoves, random));
  }
  const index = usefulSwitch(game, opponent);
  if (index !== null) return {kind: 'switch', index};
  return attackWith(strongestAttack(self, opponent).move);
}

export function chooseReplacement(game) {
  const reserves = living(game.ai);
  if (game.difficulty !== 'hard') return reserves[0];
  const opponent = active(game.player).hp ? active(game.player) : living(game.player)[0];
  let best = reserves[0];
  let bestScore = -Infinity;
  for (const candidate of reserves) {
    const {score} = evaluatePosition(candidate, opponent, true);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
