import { pokemon, typesFrench, effectiveness } from './data.js';

export const multiplier = factor => '×' + String(factor).replace('.', ',');

function coverageMoves(member, defendingType) {
  return member.moves.filter(move => !move.fallback && effectiveness(move.type, [defendingType]) > 1);
}

export function analyseTeam(team) {
  return Object.keys(typesFrench).map(type => {
    const row = {type, weak: [], resist: [], immune: [], attacks: []};
    for (const member of team) {
      const rate = effectiveness(type, member.types);
      const entry = {member, rate};
      if (rate === 0) row.immune.push(entry);
      else if (rate < 1) row.resist.push(entry);
      else if (rate > 1) row.weak.push(entry);
      for (const move of coverageMoves(member, type)) row.attacks.push({member, move});
    }
    return row;
  });
}

// A suggested counter must both take reduced damage from this type of move
// and carry an actual arena attack that hits that single defending type hard.
export function suggestMember(team, type) {
  const present = new Set(team.map(member => member.id));
  const options = [];
  for (const member of pokemon) {
    if (present.has(member.id)) continue;
    const rate = effectiveness(type, member.types);
    if (rate >= 1) continue;
    const moves = coverageMoves(member, type);
    if (!moves.length) continue;
    const move = moves.reduce((best, next) => next.power > best.power ? next : best);
    options.push({member, rate, move});
  }
  options.sort((a, b) => a.rate - b.rate || a.member.id - b.member.id);
  return options[0];
}
