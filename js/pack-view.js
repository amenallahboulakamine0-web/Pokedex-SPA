import { artworkUrl, byId, pokemon, typesFrench } from './data.js';
import { arenaPackSize, collectionGoals, rarities, rarityOf, starterSlots } from './pack-rules.js';
import { distinctCount } from './collection.js';
import { state } from './state.js';
import { badges, head, number, sprite, teamButton } from './ui.js';

const packName = starter => starter ? 'Booster de départ' : 'Booster Arène';
const percent = value => value.toLocaleString('fr-FR', {maximumFractionDigits: 2}) + ' %';

function odds(starter) {
  const rows = starter ? starterSlots.map(slot => `<li><strong>${typesFrench[slot.type]}</strong>
    <span>${slot.ids.map(id => byId.get(id).fr).join(', ')} · ${percent(100 / slot.ids.length)} chacun</span></li>`) :
    rarities.map(tier => `<li><strong>${tier.label}</strong><span>${percent(tier.percent)}</span></li>`);
  return `<details class="pack-odds" open><summary>Probabilités de tirage</summary>
    <p>${starter ? 'Un partenaire par groupe, choisi au hasard.' :
      'Chaque carte est tirée indépendamment. Toutes les espèces d’une même rareté ont la même chance. Les doublons sont possibles.'}</p>
    <ul>${rows.join('')}</ul></details>`;
}

function objectives(player) {
  const total = distinctCount(player);
  const next = collectionGoals.find(goal => goal > total);
  return `<aside class="pack-objectives plate"><h2>Gagner un booster</h2>
    <div><h3>Terminer un combat</h3><p>Jouez jusqu’au résultat contre l’IA, à la difficulté de votre choix.
    Vous gagnez un booster Arène même en cas de défaite ou de match nul.</p><a href="#battle">Entrer dans l’arène</a></div>
    <div><h3>${next ? `Réunir ${next} espèces` : 'Collection complète'}</h3>
    <p>${next ? `Découvrez encore ${next - total} espèce${next - total > 1 ? 's' : ''} pour gagner un booster bonus.` :
      'Tous les objectifs de collection sont atteints.'}</p>
    <progress value="${total}" max="${next || pokemon.length}" aria-label="Espèces obtenues"></progress>
    <a href="#collection">Mes Pokémon · ${total}/${pokemon.length}</a></div></aside>`;
}

function wrapper(starter) {
  return `<span class="foil ${starter ? 'starter-foil' : 'arena-foil'}" aria-hidden="true">
    <span class="foil-seal"></span><span class="foil-wordmark">POKÉDEX <b>ARENA</b></span>
    <img src="assets/booster-pikachu.webp" width="330" height="310" alt="">
    <span class="foil-series">${starter ? 'Premiers partenaires' : 'Ligue Arène'}</span>
    <span class="foil-count">${starter ? starterSlots.length : arenaPackSize} CARTES POKÉMON</span>
  </span>`;
}

function sealedPack(player) {
  const starter = player.opened === 0;
  const available = starter || player.boosters > 0;
  const openAction = `data-action="open-pack" data-opened="${player.opened}"`;
  const packet = available ?
    `<button class="tear-target" ${openAction} aria-label="Déchirer l’emballage du booster">${wrapper(starter)}</button>` :
    wrapper(starter);
  return `<div class="pack-desk"><section class="pack-shop plate"><div class="foil-stage">${packet}</div>
    <div class="pack-copy"><p class="pack-kicker">${starter ? 'OFFERT AUX DRESSEURS' : 'RÉCOMPENSE DE JEU'}</p>
    <h2>${packName(starter)}</h2><p>${starter ?
      'Vous recevez un Pokémon de type Plante, un de type Feu et un de type Eau. Choisissez lequel envoyer au combat.' :
      `${arenaPackSize} Pokémon parmi les ${pokemon.length} espèces de l’arène. Chaque carte peut rejoindre votre équipe.`}</p>
    ${odds(starter)}
    ${available ? `<div class="pack-open-actions"><button class="red" ${openAction}>Déchirer le booster</button>
      <button class="text-button" ${openAction} data-skip="true">Ouvrir et voir les résultats</button></div>` :
      '<a class="button red" href="#battle">Combattre pour un booster</a>'}</div></section>
    ${objectives(player)}</div>`;
}

function cardFace(pull, position, total) {
  const member = byId.get(pull.id);
  const tier = rarityOf(member);
  return `<article class="pokemon-card rarity-${tier.id}" aria-label="Carte de ${member.fr}">
    <div class="card-print"><span>${number(member.id)}</span><strong>${tier.label}</strong></div>
    <div class="card-art type-${member.types[0]}" data-art="${member.id}">${sprite(member)}</div>
    <div class="card-caption"><h2>${member.fr}</h2><div class="badges">${badges(member.types)}</div></div>
    <div class="card-edition"><span>POKÉDEX ARENA</span><span>${position + 1} / ${total}</span></div>
  </article>`;
}

// Local game sprites appear immediately and stay visible if the illustration is unavailable.
export function loadCardArtwork(root) {
  for (const art of root.querySelectorAll('[data-art]')) {
    const illustration = new Image();
    illustration.alt = '';
    illustration.onload = () => { if (art.isConnected) art.replaceChildren(illustration); };
    illustration.src = artworkUrl(art.dataset.art);
  }
}

const discovery = pull => pull.isNew ? 'Nouveau' : 'Déjà obtenu';
function reveal(player, pack) {
  const {cards, cursor} = pack;
  const pull = cards[cursor];
  const member = byId.get(pull.id);
  const identity = `data-pack="${pack.number}" data-cursor="${cursor}"`;
  return `<section class="reveal-layout plate"><div class="reveal-stage">${cardFace(pull, cursor, cards.length)}</div>
    <div class="reveal-copy"><p class="pack-kicker">${packName(pack.starter)} · Carte ${cursor + 1} sur ${cards.length}</p>
    <h2 tabindex="-1" id="reveal-title">${member.fr}</h2>
    <p><strong class="ownership">${discovery(pull)}</strong> · ${player.copies[member.id]} en collection</p>
    <p class="pull-moves"><strong>Capacités dans l’arène</strong><br>${member.moves.map(move => move.name).join(' · ')}</p>
    <div class="actions">${teamButton(member)}<a href="#team">Mon équipe</a>
      ${player.team.includes(member.id) ? '<a href="#battle">Combattre</a>' : ''}</div>
    <div class="reveal-controls"><button class="red" data-action="next-card" ${identity}>${cursor + 1 === cards.length ? 'Voir les résultats' : 'Révéler la carte suivante'}</button>
    ${cursor + 1 < cards.length ? `<button class="text-button" data-action="skip-cards" ${identity}>Passer aux résultats</button>` : ''}</div>
    </div></section>`;
}

function results(player, pack) {
  const cards = pack.cards.map((pull, index) => {
    const member = byId.get(pull.id);
    return `<div class="result-pull">${cardFace(pull, index, pack.cards.length)}
      <p><strong>${discovery(pull)}</strong> · ${player.copies[pull.id]} en collection</p>${teamButton(member)}</div>`;
  });
  return `<section class="pack-results plate"><div class="results-heading"><div><p class="pack-kicker">${packName(pack.starter)}</p>
    <h2 id="reveal-title" tabindex="-1">Résultats du booster</h2></div><a href="#collection">Mes Pokémon</a></div>
    <div class="result-grid">${cards.join('')}</div>
    ${pack.bonus ? '<p class="pack-bonus">Objectif de collection atteint ! Un booster bonus vous attend.</p>' : ''}
    <div class="result-actions"><button data-action="finish-pack" data-pack="${pack.number}">${player.boosters ? 'Voir mes boosters disponibles' : 'Retour aux boosters'}</button>
      ${player.team.length ? '<a href="#team">Mon équipe</a><a class="button red" href="#battle">Combattre avec mon équipe</a>' : '<p>Ajoutez un Pokémon pour entrer dans l’arène.</p>'}</div>
    </section>`;
}

export function packsView() {
  const player = state.player;
  const available = player.boosters + Number(player.opened === 0);
  const title = head('Boosters', 'Découvrez vos Pokémon, composez votre équipe et partez au combat.',
    `<span class="counter">${available} booster${available > 1 ? 's' : ''} disponible${available > 1 ? 's' : ''}</span>`);
  if (!player.pack) return title + sealedPack(player);
  return title + (player.pack.cursor < player.pack.cards.length ? reveal(player, player.pack) : results(player, player.pack));
}
