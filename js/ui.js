import { spriteUrl, typesFrench } from './data.js';
import { distinctCount } from './collection.js';
import { state } from './state.js';

export const number = id => '#' + String(id).padStart(3, '0');
export const badge = type => `<span class="type type-${type}">${typesFrench[type]}</span>`;
export const badges = types => types.map(badge).join('');
export const formatMultiplier = factor => '×' + String(factor).replace('.', ',');
export const ownershipLabel = copies => copies ? `Obtenu ×${copies}` : 'À découvrir';

export function sprite(member, classes = '', back = false) {
  return `<img class="sprite ${classes}" src="${spriteUrl(member.id, back)}" alt="" draggable="false">`;
}

export function head(title, description, aside = '') {
  return `<div class="page-head">
    <div><h1>${title}</h1><p>${description}</p></div>
    ${aside}
  </div>`;
}

export function teamButton(member) {
  const inTeam = state.player.team.includes(member.id);
  return `<button data-action="add" data-id="${member.id}" ${inTeam ? 'disabled' : ''}>${inTeam ? 'Dans mon équipe' : 'Ajouter à mon équipe'}</button>`;
}

export function empty() {
  const owned = distinctCount(state.player) > 0;
  return `<section class="empty plate">
    <span class="empty-ball" aria-hidden="true"></span>
    <h2>Votre équipe vous attend</h2>
    <p>${owned ? 'Choisissez un partenaire dans votre collection pour commencer le combat.' : 'Votre booster de départ contient trois partenaires. Ajoutez-en un à votre équipe pour combattre.'}</p>
    <div class="actions"><a href="${owned ? '#collection' : '#boosters'}" class="button red">${owned ? 'Choisir dans mes Pokémon' : 'Ouvrir mon booster de départ'}</a></div>
  </section>`;
}
