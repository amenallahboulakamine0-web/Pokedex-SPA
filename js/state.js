import { byId, byName } from './data.js';

const storageKey = 'pokemon_team';
const legacyKey = 'team';
export const teamLimit = 6;

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

export function loadTeam() {
  // An explicitly empty SPA save is a valid team, even when an older save exists.
  const entries = readArray(storageKey) ?? readArray(legacyKey) ?? [];
  const team = [];
  for (const entry of entries) {
    const member = byId.get(Number(entry?.id ?? entry)) || byName.get(entry?.name ?? entry);
    if (member && !team.includes(member)) team.push(member);
    if (team.length === teamLimit) break;
  }
  return team;
}

export const state = {
  team: loadTeam(),

  persist() {
    // Older SPA builds expect these three fields. Game stats and sprites come
    // from the catalogue, never from a stale or user-edited storage record.
    const save = this.team.map(({id, name}) => ({
      id, name, image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`
    }));
    try {
      localStorage.setItem(storageKey, JSON.stringify(save));
      return true;
    } catch {
      return false;
    }
  },

  add(member) {
    if (!member || this.team.length >= teamLimit || this.team.includes(member)) return false;
    this.team.push(member);
    return true;
  },

  remove(id) {
    this.team = this.team.filter(member => member.id !== id);
  }
};

export function listenToTeam(callback) {
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === legacyKey || event.key === null) {
      state.team = loadTeam();
      callback();
    }
  });
}
