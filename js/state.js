import { byId, byName } from './data.js';
import { createPlayer, teamLimit } from './collection.js';
export { teamLimit };

const storageKey = 'pokemon_team';
const legacyKey = 'team';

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
  player: createPlayer(loadTeam()),
  get team() { return this.player.team.map(id => byId.get(id)); }
};

let connection;
let updates;

function database() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('pokedex-arena-collection', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('records');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = null; };
        resolve(db);
      };
    }).catch(error => { connection = null; throw error; });
  }
  return connection;
}

// IndexedDB serializes read/write transactions across tabs. Read the current
// player inside the transaction, and only publish the new state after commit.
export async function savePlayer(change, battleId = null) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('records', 'readwrite');
    const records = tx.objectStore('records');
    const receipt = battleId ? records.get('battle/' + battleId) : null;
    const read = records.get('player');
    let player, changed, failure;
    read.onsuccess = () => {
      try {
        player = read.result ?? createPlayer(loadTeam());
        changed = !receipt?.result && Boolean(change?.(player));
        if (changed || !read.result) {
          player.revision++;
          records.put(player, 'player');
          if (receipt && changed) records.put(true, 'battle/' + battleId);
        }
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.onabort = () => reject(failure || tx.error || Error('Sauvegarde interrompue'));
    tx.oncomplete = () => {
      if (player.revision >= state.player.revision) state.player = player;
      if (changed) updates?.postMessage(player.revision);
      resolve(changed);
    };
  });
}

export function creditBattle(id) {
  return savePlayer(player => {
    player.boosters++;
    player.battles++;
    return true;
  }, id);
}

export function listenToPlayer(onUpdate) {
  async function refresh() {
    const before = state.player;
    try {
      await savePlayer();
      if (state.player.revision > before.revision) onUpdate(before);
    } catch { /* The current screen still works; explicit saves report failures. */ }
  }
  if ('BroadcastChannel' in window) {
    updates = new BroadcastChannel('pokedex-arena-collection');
    updates.onmessage = refresh;
  }
  window.addEventListener('focus', refresh);
}
