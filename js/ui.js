import { spriteUrl, typesFrench } from './data.js';

export const number = id => '#' + String(id).padStart(3, '0');
export const badge = type => `<span class="type type-${type}">${typesFrench[type]}</span>`;
export const badges = types => types.map(badge).join('');
export const formatMultiplier = factor => '×' + String(factor).replace('.', ',');

export function sprite(member, classes = '', back = false) {
  return `<img class="sprite ${classes}" src="${spriteUrl(member.id, back)}" alt="" draggable="false">`;
}

export function head(title, description, aside = '') {
  return `<div class="page-head">
    <div><h1>${title}</h1><p>${description}</p></div>
    ${aside}
  </div>`;
}

export function empty() {
  return `<section class="empty plate">
    <span class="empty-ball" aria-hidden="true"></span>
    <h2>Votre équipe vous attend</h2>
    <p>Choisissez vos Pokémon dans le répertoire ou commencez avec Bulbizarre, Salamèche et Carapuce.</p>
    <div class="actions">
      <a href="#home" class="button red">Choisir mes Pokémon</a>
      <button type="button" data-action="starter">Former le trio de départ</button>
    </div>
  </section>`;
}
