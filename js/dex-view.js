import { pokemon, typesFrench } from './data.js';
import { distinctCount } from './collection.js';
import { state } from './state.js';
import { number, badges, sprite, head, teamButton, ownershipLabel } from './ui.js';

const pageSize = 7;
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const dex = {query: '', type: '', owned: false, selected: pokemon[0], page: 0};

function matchingPokemon() {
  const query = normalize(dex.query).replace(/^#/, '');
  const id = /^\d+$/.test(query) ? Number(query) : null;
  return pokemon.filter(member => {
    if (dex.owned && !state.player.copies[member.id]) return false;
    if (dex.type && !member.types.includes(dex.type)) return false;
    const names = [member.name, member.en, member.fr];
    return !query || member.id === id || names.some(name => normalize(name).includes(query));
  });
}

function reader(member) {
  const copies = state.player.copies[member.id] || 0;
  return `<article class="reader" aria-label="Pokémon sélectionné">
    <div class="screen-rim">
      <div class="lcd">
        <div class="screen-id"><span>FICHE</span><strong>${number(member.id)}</strong></div>
        <div class="crosshairs" aria-hidden="true"></div>${sprite(member, 'hero-sprite')}
        <span class="scan-label">${ownershipLabel(copies).toUpperCase()}</span>
      </div>
      <div class="rim-foot" aria-hidden="true"><i></i><b></b></div>
    </div>
    <div class="reader-info">
      <div class="reader-name"><h2 tabindex="-1" id="selected-name">${member.fr}</h2>
        <div class="badges">${badges(member.types)}</div></div>
      <dl class="specs">
        <div><dt>Taille</dt><dd>${member.height.toLocaleString('fr-FR')} m</dd></div>
        <div><dt>Poids</dt><dd>${member.weight.toLocaleString('fr-FR')} kg</dd></div>
        <div><dt>PV de base</dt><dd>${member.stats.hp}</dd></div>
      </dl>
      <div class="actions">
        ${copies ? teamButton(member) : '<a class="button" href="#boosters">Voir les boosters</a>'}
        <button data-action="detail" data-id="${member.id}">Fiche et évolutions</button>
      </div>
    </div>
  </article>`;
}

export function homeView() {
  const shortcuts = `<div class="head-links">
    <button class="mobile-search" data-action="find">Rechercher</button>
    <a href="#tester">Tester mon équipe</a><a href="#battle">Entrer dans l’arène</a>
  </div>`;
  const title = head('Pokédex national', 'Parcourez toutes les espèces ou retrouvez les Pokémon de vos boosters.', shortcuts);
  const types = Object.entries(typesFrench).sort(([, a], [, b]) => a.localeCompare(b, 'fr'));
  return title + `<div class="dex-body">
    <div id="reader"></div>
    <section class="directory plate" aria-labelledby="directory-title">
      <div class="panel-title"><h2 id="directory-title">Répertoire</h2><span class="counter">${pokemon.length} espèces</span></div>
      <div class="dex-scope"><a href="#home" ${!dex.owned ? 'aria-current="true"' : ''}>Tout le Pokédex</a>
        <a href="#collection" ${dex.owned ? 'aria-current="true"' : ''}>Mes Pokémon (${distinctCount(state.player)})</a></div>
      <div class="filters">
        <label>Rechercher<input id="searchInput" type="search" placeholder="Nom français, anglais ou numéro" autocomplete="off"></label>
        <label>Type<select id="typeFilter"><option value="">Tous les types</option>
          ${types.map(([key, name]) => `<option value="${key}">${name}</option>`).join('')}
        </select></label>
      </div>
      <div id="list"></div>
    </section>
  </div>`;
}

function directoryRow(member) {
  return `<button class="dex-row" data-action="select" data-id="${member.id}" aria-pressed="${member === dex.selected}">
    ${sprite(member)}<span class="row-number">${number(member.id)}</span>
    <span class="dex-name"><strong>${member.fr}</strong><small>${ownershipLabel(state.player.copies[member.id])}</small></span><span class="row-type">${badges(member.types)}</span>
  </button>`;
}

export function paintDex(resetSelection = false) {
  const results = matchingPokemon();
  const pages = Math.ceil(results.length / pageSize);
  dex.page = Math.min(dex.page, Math.max(0, pages - 1));
  const start = dex.page * pageSize;
  const rows = results.slice(start, start + pageSize);
  if (resetSelection || !results.includes(dex.selected)) dex.selected = rows[0];

  const emptyCollection = dex.owned && !distinctCount(state.player);
  document.querySelector('#reader').innerHTML = dex.selected ? reader(dex.selected) : `
    <div class="empty plate"><h2>${emptyCollection ? 'Aucun Pokémon obtenu' : 'Aucun signal'}</h2>
    ${emptyCollection ? '<p>Votre premier booster vous attend.</p><a class="button red" href="#boosters">Ouvrir mon booster</a>' :
      '<p>Essayez un autre nom ou changez le type.</p><button data-action="clear">Effacer les filtres</button>'}</div>`;
  const count = rows.length ? `${start + 1}–${start + rows.length} sur ${results.length}` : '0 résultat';
  document.querySelector('#list').innerHTML = rows.map(directoryRow).join('') + `
    <div class="pager">
      <button data-action="prev" aria-label="Page précédente" ${dex.page === 0 ? 'disabled' : ''}>‹</button>
      <span>${count}</span>
      <button data-action="next" aria-label="Page suivante" ${dex.page + 1 >= pages ? 'disabled' : ''}>›</button>
    </div>`;
}

export function selectInDex(member) {
  dex.query = '';
  dex.type = '';
  dex.owned = false;
  dex.selected = member;
  dex.page = Math.max(0, Math.floor(pokemon.indexOf(member) / pageSize));
}
