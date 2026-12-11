import { byId } from './data.js';
import { collectionGoals, drawPack } from './pack-rules.js';

export const teamLimit = 6;
export const distinctCount = player => Object.keys(player.copies).length;
const goalsReached = count => collectionGoals.filter(goal => count >= goal).length;

export function createPlayer(legacyTeam) {
  const team = legacyTeam.map(member => member.id);
  return {
    team, copies: Object.fromEntries(team.map(id => [id, 1])),
    boosters: goalsReached(team.length), opened: 0, pack: null, battles: 0, revision: 0
  };
}

// Mutations run inside a single save transaction. The printed pack number
// also identifies the sealed wrapper, so a stale click cannot spend a new pack.
export function openPack(player, expectedOpened, random = Math.random) {
  if (player.pack || player.opened !== expectedOpened) return false;
  const starter = player.opened === 0;
  if (!starter && player.boosters < 1) return false;
  const before = distinctCount(player);
  const cards = drawPack(starter, random).map(({id}) => {
    const previous = player.copies[id] || 0;
    player.copies[id] = previous + 1;
    return {id, isNew: previous === 0};
  });
  const bonus = goalsReached(distinctCount(player)) - goalsReached(before);
  if (!starter) player.boosters--;
  player.boosters += bonus;
  player.opened++;
  player.pack = {number: player.opened, starter, cards, cursor: 0, bonus};
  return true;
}

export function advanceReveal(player, number, cursor, skip = false) {
  const pack = player.pack;
  if (!pack || pack.number !== number || pack.cursor !== cursor || cursor >= pack.cards.length) return false;
  pack.cursor = skip ? pack.cards.length : cursor + 1;
  return true;
}

export function putAwayPack(player, number) {
  if (player.pack?.number !== number || player.pack.cursor !== player.pack.cards.length) return false;
  player.pack = null;
  return true;
}

export function editTeam(player, action, id, replaceId) {
  if (!byId.has(id) || !player.copies[id]) return false;
  const team = player.team;
  const index = team.indexOf(id);
  if (action === 'add' && index === -1 && team.length < teamLimit) {
    team.push(id);
  } else if (action === 'replace' && index === -1 && team.includes(replaceId)) {
    team[team.indexOf(replaceId)] = id;
  } else if (action === 'remove' && index >= 0) {
    team.splice(index, 1);
  } else if (action === 'lead' && index > 0) {
    team.splice(index, 1);
    team.unshift(id);
  } else {
    return false;
  }
  return true;
}
