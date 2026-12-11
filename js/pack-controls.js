import { byId } from './data.js';
import { advanceReveal, editTeam, openPack, putAwayPack, teamLimit } from './collection.js';
import { state, savePlayer } from './state.js';
import { sprite } from './ui.js';

const replacement = document.querySelector('#replaceDialog');
document.querySelector('#cancelReplacement').onclick = () => replacement.close();
replacement.addEventListener('click', event => { if (event.target === replacement) replacement.close(); });

function chooseReplacement(member) {
  replacement.querySelector('#replacement-description').textContent =
    `L’équipe est complète. Choisissez la place de ${member.fr}. Le partenaire remplacé reste dans votre collection.`;
  replacement.querySelector('.replacement-list').innerHTML = state.team.map((old, i) =>
    `<button data-action="replace" data-id="${member.id}" data-old="${old.id}">
      ${sprite(old)}<span>Remplacer ${old.fr}</span><small>Place ${i + 1}</small></button>`).join('');
  if (!replacement.open) replacement.showModal();
}

export async function rosterAction(button) {
  const {action, id, old} = button.dataset;
  const member = byId.get(Number(id));
  if (!member) return;
  if (action === 'add' && state.team.length === teamLimit && !state.team.includes(member)) {
    chooseReplacement(member);
    return;
  }
  const changed = await savePlayer(player => editTeam(player, action, member.id, Number(old)));
  if (!changed && action === 'add' && state.team.length === teamLimit && !state.team.includes(member)) {
    chooseReplacement(member);
    return;
  }
  if (replacement.open) replacement.close();
  if (!changed) return {changed, message: 'L’équipe a déjà été modifiée.'};
  const messages = {add: 'rejoint votre équipe.', replace: 'rejoint votre équipe.',
    lead: 'passe en tête.', remove: 'quitte votre équipe.'};
  return {changed, message: `${member.fr} ${messages[action]}`};
}

export async function packAction(button) {
  const {action, opened, pack, cursor, skip} = button.dataset;
  if (action === 'open-pack') {
    const changed = await savePlayer(player => {
      if (!openPack(player, Number(opened))) return false;
      if (skip) player.pack.cursor = player.pack.cards.length;
      return true;
    });
    if (changed && button.isConnected && !skip && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      button.closest('.pack-shop').classList.add('tearing');
      await new Promise(resolve => setTimeout(resolve, 290));
    }
  } else if (action === 'finish-pack') {
    await savePlayer(player => putAwayPack(player, Number(pack)));
  } else {
    await savePlayer(player => advanceReveal(player, Number(pack), Number(cursor), action === 'skip-cards'));
  }
}
