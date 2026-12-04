import { effectiveness, moves } from './data.js';

export const PP = 5;
export const living = side => side.team.filter(member => member.hp > 0);
export const active = side => side.team[side.index];

export function canSwitchTo(side, index) {
  return Number.isInteger(index) && index !== side.index && side.team[index]?.hp > 0;
}

export function moveEffectiveness(move, defendingTypes) {
  // Lutte is typeless in the arena, including when the tester evaluates coverage.
  return move.fallback ? 1 : effectiveness(move.type, defendingTypes);
}

export function fighter(species) {
  const maxHp = species.stats.hp + 60;
  const pp = Object.fromEntries(species.moves.map(move => [move.id, PP]));
  return {species, maxHp, hp: maxHp, pp};
}

export function legalMoves(member) {
  const available = member.species.moves.filter(move => !move.fallback && member.pp[move.id] > 0);
  return available.length ? available : [moves.struggle];
}

// Level 50, zero training bonuses, fixed damage rolls. Both sides use this
// function for actual damage; the hard AI also uses it to forecast its options.
export function damage(attacker, move, defender) {
  const factor = moveEffectiveness(move, defender.species.types);
  if (factor === 0) return 0;
  const physical = move.category === 'physical';
  const attack = attacker.species.stats[physical ? 'attack' : 'spAttack'] + 5;
  const defense = defender.species.stats[physical ? 'defense' : 'spDefense'] + 5;
  const baseDamage = Math.floor(22 * move.power * attack / (50 * defense)) + 2;
  const sameType = !move.fallback && attacker.species.types.includes(move.type) ? 1.5 : 1;
  return Math.max(1, Math.floor(baseDamage * sameType * factor));
}
