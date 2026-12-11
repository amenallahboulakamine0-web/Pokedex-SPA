import { entries, moveList, typeChart, typesFrench } from './catalog/species.js';
import sprites1 from './catalog/sprites-1.js';
import sprites2 from './catalog/sprites-2.js';
import sprites3 from './catalog/sprites-3.js';
import sprites4 from './catalog/sprites-4.js';
import sprites5 from './catalog/sprites-5.js';
import sprites6 from './catalog/sprites-6.js';

export { typesFrench };
export const moves = Object.fromEntries(moveList.map(move => [move.id, move]));
const families = new Map();
const spritePairs = Object.assign({}, sprites1, sprites2, sprites3, sprites4, sprites5, sprites6);

export const pokemon = entries.map(([
  id, name, species, fr, en, types, stats, learned, chain, parent, height, weight, abilities, parentForm
]) => {
  if (!families.has(chain)) families.set(chain, []);
  const family = families.get(chain);
  family.push(id);
  const [hp, attack, defense, spAttack, spDefense, speed] = stats;
  return {
    id, name, species, fr, en, types, height, weight, abilities, parentForm,
    stats: { hp, attack, defense, spAttack, spDefense, speed },
    moves: learned.map(slug => moves[slug]), family, parent: parent || null
  };
});

export const byId = new Map(pokemon.map(member => [member.id, member]));
// Build each family from its root, including baby Pokémon with later Pokédex numbers.
for (const family of families.values()) {
  const ordered = [];
  function visit(parent) {
    for (const id of family) {
      if (byId.get(id).parent !== parent) continue;
      ordered.push(id);
      visit(id);
    }
  }
  visit(null);
  family.splice(0, family.length, ...ordered);
}

export const byName = new Map();
for (const member of pokemon) {
  byName.set(member.name, member);
  byName.set(member.species, member);
}

export function effectiveness(attackType, defenderTypes) {
  const factors = typeChart[attackType] || {};
  const types = Array.isArray(defenderTypes) ? defenderTypes : [defenderTypes];
  return types.reduce((product, type) => product * (factors[type] ?? 1), 1);
}

export function spriteUrl(id, back = false) {
  const pair = spritePairs[id];
  return pair ? 'data:image/webp;base64,' + pair[back ? 1 : 0] : '';
}

export function artworkUrl(id) {
  const revision = '973dceb6126d0baa641c5ffd54d2537db938d95c';
  return `https://raw.githubusercontent.com/PokeAPI/sprites/${revision}/sprites/pokemon/other/official-artwork/${id}.png`;
}
