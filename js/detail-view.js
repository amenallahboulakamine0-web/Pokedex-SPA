import { state } from './state.js';
import { artworkUrl, byId } from './data.js';
import { number, badge, badges, sprite, ownershipLabel } from './ui.js';

const statNames = {
  hp: 'PV', attack: 'Attaque', defense: 'Défense',
  spAttack: 'Attaque spéciale', spDefense: 'Défense spéciale', speed: 'Vitesse'
};

function familyBranch(member, selected, family) {
  const children = family.filter(relative => relative.parent === member.id);
  const branches = children.map(child => familyBranch(child, selected, family));
  const form = member.parentForm ? `<small>Depuis ${member.parentForm}</small>` : '';
  return `<li>
    ${form}<button data-action="evolution" data-id="${member.id}" ${member === selected ? 'aria-current="true"' : ''}>
      ${sprite(member)}${member.fr}</button>
    ${branches.length ? `<ul>${branches.join('')}</ul>` : ''}
  </li>`;
}

function evolutionTree(member) {
  const family = member.family.map(id => byId.get(id));
  if (family.length === 1) return '<p>Cette espèce n’a pas d’évolution.</p>';
  const roots = family.filter(relative => !relative.parent);
  return `<ul class="family">${roots.map(root => familyBranch(root, member, family)).join('')}</ul>`;
}

export function showDetails(member) {
  const stats = Object.entries(statNames).map(([key, label]) => {
    const value = member.stats[key];
    return `<div><dt>${label}</dt><dd aria-hidden="true"><i style="width:${value / 255 * 100}%"></i></dd><dd>${value}</dd></div>`;
  });
  const attacks = member.moves.map(move => `<li>
    <strong>${move.name}</strong> ${move.fallback ? 'Sans type' : badge(move.type)}
    <span>Puissance ${move.power}</span></li>`);

  document.querySelector('#modalBody').innerHTML = `
    <span class="eyebrow">FICHE ${number(member.id)} · ${ownershipLabel(state.player.copies[member.id])}</span><h2 id="modalTitle">${member.fr}</h2>
    <div class="detail-portrait">${sprite(member)}
      <div><div class="badges">${badges(member.types)}</div>
        <p>${member.height.toLocaleString('fr-FR')} m · ${member.weight.toLocaleString('fr-FR')} kg</p>
        <p><strong>Talents</strong><br>${member.abilities.join(' · ')}</p>
        <a href="${artworkUrl(member.id)}"
          target="_blank" rel="noopener noreferrer">Voir l’illustration officielle</a>
      </div>
    </div>
    <h3>Statistiques de base</h3><dl class="stats">${stats.join('')}</dl>
    <h3>Capacités de l’arène</h3><ul class="move-list">${attacks.join('')}</ul>
    <h3>Famille d’évolution</h3>${evolutionTree(member)}`;
  const dialog = document.querySelector('#statsModal');
  if (!dialog.open) dialog.showModal();
  else document.querySelector('#closeStats').focus();
  dialog.scrollTop = 0;
}
