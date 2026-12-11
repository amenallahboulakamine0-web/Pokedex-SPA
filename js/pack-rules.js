import { byId, pokemon } from './data.js';

// Each starter slot picks one species uniformly. The groups are disjoint.
export const starterSlots = [
  {type: 'grass', ids: [1, 152, 252, 387]},
  {type: 'fire', ids: [4, 155, 255, 390]},
  {type: 'water', ids: [7, 158, 258, 393]}
];

export const arenaPackSize = 3;
// Arena rarities are based on total base stats and leave every species obtainable.
export const rarities = [
  {id: 'common', label: 'Commune', minStats: 0, percent: 60},
  {id: 'uncommon', label: 'Peu commune', minStats: 400, percent: 27},
  {id: 'rare', label: 'Rare', minStats: 500, percent: 10},
  {id: 'holo', label: 'Ultra rare', minStats: 580, percent: 3}
];
export const collectionGoals = [6, 12, 24, 50, 100, 200, 350, pokemon.length];

export function rarityOf(member) {
  const total = Object.values(member.stats).reduce((sum, value) => sum + value, 0);
  return rarities.findLast(tier => total >= tier.minStats);
}

const arenaPools = new Map(rarities.map(tier => [tier, []]));
for (const member of pokemon) arenaPools.get(rarityOf(member)).push(member);

function pick(items, random) {
  return items[Math.floor(random() * items.length)];
}

function arenaPull(random) {
  let roll = random() * 100;
  for (const tier of rarities) {
    if (roll < tier.percent) return pick(arenaPools.get(tier), random);
    roll -= tier.percent;
  }
  throw Error('Les probabilités doivent totaliser 100 %.');
}

export function drawPack(isStarter, random = Math.random) {
  if (isStarter) return starterSlots.map(slot => byId.get(pick(slot.ids, random)));
  return Array.from({length: arenaPackSize}, () => arenaPull(random));
}
