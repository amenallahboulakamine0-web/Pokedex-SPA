import { state, teamLimit } from './state.js';
import { number, badges, sprite, head, empty } from './ui.js';

function partySlot(member, index) {
  const position = String(index + 1).padStart(2, '0');
  if (!member) {
    return `<a href="#collection" class="party-slot vacant"><b>${position}</b><span>+ Ajouter un Pokémon</span></a>`;
  }
  const leadButton = index > 0 ?
    `<button data-action="lead" data-id="${member.id}">Placer en tête</button>` : '';
  return `<article class="party-slot">
    <div class="slot-sprite"><span>${position}</span>${sprite(member)}</div>
    <div class="slot-data">
      <span class="eyebrow">${index ? number(member.id) : 'PREMIER AU COMBAT'}</span>
      <h2>${member.fr}</h2><div class="badges">${badges(member.types)}</div>
      <p>${member.moves.map(move => move.name).join(' · ')}</p>
      <div class="slot-actions">
        <button data-action="detail" data-id="${member.id}">Fiche</button>
        ${leadButton}
        <button data-action="remove" data-id="${member.id}">Retirer</button>
      </div>
    </div>
  </article>`;
}

export function teamView() {
  const counter = `<span class="counter team-counter">${state.team.length} / ${teamLimit} Pokémon</span>`;
  const title = head('Mon équipe', 'Votre sélection est enregistrée sur ce navigateur. Le premier Pokémon ouvre le combat.', counter);
  if (!state.team.length) return title + empty();

  const slots = Array.from({length: teamLimit}, (_, index) => partySlot(state.team[index], index));
  return title + `<div class="team-tools">
    <a href="#collection">Modifier la sélection</a>
    <div class="actions">
      <a class="button" href="#tester">Tester mon équipe</a>
      <a class="button red" href="#battle">Entrer dans l’arène</a>
    </div></div>
    <div class="party-grid">${slots.join('')}</div>`;
}
