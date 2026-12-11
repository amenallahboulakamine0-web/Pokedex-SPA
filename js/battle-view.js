import { typesFrench } from './data.js';
import { difficultyNames } from './ai.js';
import { active, canSwitchTo, legalMoves, moveEffectiveness, PP } from './combat-rules.js';
import { fieldState, opponentsFor } from './battle.js';
import { empty, formatMultiplier, head, sprite } from './ui.js';

const strategies = {
  easy: 'L’adversaire tire une capacité disponible au hasard.',
  normal: 'Il privilégie les capacités efficaces contre le Pokémon en face.',
  hard: 'Il estime les dégâts, les PV restants et l’intérêt d’un changement.'
};

function rules() {
  return `<details class="rules plate">
    <summary>Règles de l’arène</summary>
    <ul>
      <li>Les deux équipes ont la même taille et combattent au niveau 50. Pour une même équipe, les adversaires sont identiques aux trois difficultés.</li>
      <li>Chaque tour, choisissez une capacité ou un changement. Les changements passent en premier, puis la Vitesse départage les attaques. Une égalité se joue à pile ou face.</li>
      <li>Une attaque physique utilise l’Attaque et la Défense. Une attaque spéciale utilise leurs équivalents spéciaux. Une capacité du type du lanceur gagne un bonus de 50 %. Les deux types de la cible se combinent.</li>
      <li>Une immunité annule toujours les dégâts. Sinon, la précision indiquée sur la capacité détermine si elle touche. Une attaque ratée consomme aussi un PP. Les talents, objets, statuts et effets secondaires sont désactivés.</li>
      <li>Chaque capacité dispose de ${PP} PP (utilisations). Si aucune attaque n’est disponible, Lutte frappe sans type et coûte un quart des PV maximum du lanceur.</li>
      <li>Après un K.O., le remplacement est gratuit. Mettez tous les adversaires K.O. pour gagner. Un double K.O. final donne un match nul.</li>
    </ul>
  </details>`;
}

export function describeEvent(event) {
  const name = event.fighter.species.fr;
  const knockout = event.fighter.hp === 0 ? ` ${name} est K.O. !` : '';
  if (event.kind === 'switch') {
    return event.side === 'player' ? `À toi, ${name} !` : `L’adversaire envoie ${name}.`;
  }
  if (event.kind === 'recoil') return `${name} perd ${event.lost} PV à cause du recul.${knockout}`;
  const use = `${event.attacker.fr} utilise ${event.move.name}.`;
  if (event.outcome === 'miss') return `${use} Raté ! ${name} évite l’attaque.`;
  if (event.outcome === 'immune') return `${use} Aucun effet sur ${name} (0 PV perdus).`;
  const effect = event.factor > 1 ? ' Super efficace !' : event.factor < 1 ? ' Peu efficace.' : '';
  return `${use} ${name} perd ${event.lost} PV.${effect}${knockout}`;
}

export function statusCard(member, side) {
  const {hp, maxHp, species, remaining, total} = member;
  const fraction = hp / maxHp;
  const hpColor = fraction <= 0.2 ? 'critical' : fraction <= 0.5 ? 'low' : '';
  const player = side === 'player';
  return `<div class="hud ${player ? 'player-hud' : 'enemy-hud'}" data-side="${side}">
    <small>${player ? 'Votre équipe' : 'Adversaire'} · ${remaining}/${total} en jeu</small>
    <div><strong>${species.fr}</strong><span>N.50</span></div>
    <div class="hp-line"><b>PV</b><span class="hp-meter ${hpColor}" role="meter" aria-label="PV de ${species.fr}"
      aria-valuemin="0" aria-valuemax="${maxHp}" aria-valuenow="${hp}"><i style="transform:scaleX(${fraction})"></i></span></div>
    <span class="hp-number">${hp} / ${maxHp}</span>
  </div>`;
}

function field(player, enemy, game) {
  return `<div class="field" aria-label="Terrain de combat">
    ${game ? statusCard(fieldState(game.ai), 'ai') : '<span class="field-tag enemy-tag">Adversaire</span>'}
    <div class="fighter enemy ${game && !active(game.ai).hp ? 'ko' : ''}" data-side="ai">${sprite(enemy)}</div>
    <div class="fighter player ${game && !active(game.player).hp ? 'ko' : ''}" data-side="player">${sprite(player, '', true)}</div>
    ${game ? statusCard(fieldState(game.player), 'player') : '<span class="field-tag player-tag">Votre équipe</span>'}
  </div>`;
}

function lobby(team, selectedDifficulty) {
  const opponents = opponentsFor(team);
  const options = Object.entries(difficultyNames).map(([key, name]) => `<label class="difficulty">
    <input type="radio" name="difficulty" value="${key}" ${key === selectedDifficulty ? 'checked' : ''}>
    <span><strong>${name}</strong><small>${strategies[key]}</small></span></label>`).join('');
  return `<div class="arena-layout">
    <div class="arena-frame">
      ${field(team[0], opponents[0])}
      <div class="brief"><h2>${team[0].fr} contre ${opponents[0].fr}</h2>
      <p>En réserve chez l’adversaire · ${opponents.slice(1).map(p => p.fr).join(', ') || 'aucun Pokémon'}</p></div>
    </div>
    <div class="plate preflight">
      <fieldset><legend>Choisir la difficulté</legend>${options}</fieldset>
      <p>Chaque combat terminé rapporte un booster Arène.</p>
      <button class="red" data-action="start">Commencer le combat</button>
      <a href="#team">Revoir mon équipe</a>
    </div></div>`;
}

function moveButton(member, target, move) {
  const effect = moveEffectiveness(move, target.species.types);
  const typeLabel = move.fallback ? 'Sans type' : typesFrench[move.type];
  const pp = move.fallback ? '∞' : `${member.pp[move.id]}/${PP}`;
  return `<button class="move-button" data-action="move" data-move="${move.id}">
    <strong>${move.name}</strong><span>${typeLabel} · Puiss. ${move.power} · Préc. ${move.accuracy} % · ${pp} PP</span>
    <small>${effect === 0 ? 'Sans effet' : `Efficacité ${formatMultiplier(effect)}`}</small></button>`;
}

function switchButtons(side) {
  return side.team.map((member, index) => {
    let label = `${member.hp}/${member.maxHp} PV`;
    if (index === side.index) label = 'En jeu';
    else if (member.hp === 0) label = 'K.O.';
    return `<button class="bench-button" data-action="switch" data-index="${index}" ${canSwitchTo(side, index) ? '' : 'disabled'}>
      ${sprite(member.species)}<span><strong>${member.species.fr}</strong><small>${label}</small></span></button>`;
  }).join('');
}

function commandPanel(game, benchOpen) {
  const member = active(game.player);
  if (game.phase === 'end') {
    const titles = {player:'Victoire !', ai:'Défaite', draw:'Match nul'};
    const turns = game.turn - 1;
    return `<div class="battle-result"><h2 id="battle-prompt" tabindex="-1">${titles[game.winner]}</h2>
      <p>${turns} ${turns === 1 ? 'tour disputé' : 'tours disputés'} contre l’IA ${difficultyNames[game.difficulty]}.</p>
      ${game.reward === 'saved' ? '<p class="pack-bonus">Booster Arène gagné !</p><a class="button red" href="#boosters">Voir mes boosters</a>' :
        game.reward === 'error' ? '<p>Le booster n’a pas pu être enregistré.</p><button data-action="retry-reward">Réessayer la sauvegarde</button>' : '<p>Enregistrement du booster.</p>'}
      <div class="actions"><button data-action="lobby">Rejouer</button>
      <a class="button" href="#team">Ajuster mon équipe</a></div></div>`;
  }
  if (game.phase === 'replace' || benchOpen) {
    return `<h2 id="battle-prompt" tabindex="-1">${game.phase === 'replace' ? 'Choisissez un remplaçant' : 'Changer de Pokémon'}</h2>
      <p>${game.phase === 'replace' ? 'Votre Pokémon est K.O. Le remplacement est gratuit.' : 'Le changement utilise votre tour.'}</p>
      <div class="bench">${switchButtons(game.player)}</div>
      ${game.phase === 'action' ? '<button data-action="bench">Retour aux capacités</button>' : ''}`;
  }
  const attacks = legalMoves(member).map(m => moveButton(member, active(game.ai), m)).join('');
  const canSwitch = game.player.team.some((_, index) => canSwitchTo(game.player, index));
  return `<h2 id="battle-prompt" tabindex="-1">Que doit faire ${member.species.fr} ?</h2>
    <div class="moves">${attacks}</div>
    <button data-action="bench" ${canSwitch ? '' : 'disabled'}>Changer de Pokémon</button>`;
}

function historyEntry({turn, events}) {
  const title = turn ? `Tour ${turn} · ` : '';
  return `<li>${title}${events.map(describeEvent).join(' ')}</li>`;
}

function turnLabel(game) {
  const turn = game.phase === 'end' ? game.turn - 1 : game.turn;
  return `IA ${difficultyNames[game.difficulty]} · Tour ${turn}`;
}

// The field and its live journal were updated at each impact. Keep them mounted
// so an open history, screen reader announcement or focused link stays in place.
export function finishTurn(root, game) {
  const commands = root.querySelector('.commands');
  commands.innerHTML = commandPanel(game, false);
  commands.removeAttribute('aria-busy');
  root.querySelector('.page-head p').textContent = turnLabel(game);
  root.querySelector('.battle-history').insertAdjacentHTML('beforeend', historyEntry(game.history.at(-1)));
  if (game.phase === 'end') root.querySelector('.leave')?.remove();
}

function currentBattle(game, benchOpen) {
  const opening = `Le duel commence ! ${game.player.team[0].species.fr} affronte ${game.ai.team[0].species.fr}.`;
  const lastRound = game.history.at(-1);
  const messages = lastRound ? lastRound.events.map(event =>
    `<p data-outcome="${event.outcome || event.kind}">${describeEvent(event)}</p>`).join('') : `<p>${opening}</p>`;
  return `<div class="arena-layout">
    <div class="arena-frame">
      ${field(active(game.player).species, active(game.ai).species, game)}
      <div class="brief" role="status" aria-live="polite"><span class="eyebrow">JOURNAL DE COMBAT</span><div class="battle-lines">${messages}</div></div>
    </div>
    <section class="plate commands">${commandPanel(game, benchOpen)}</section>
    </div>
    <details class="rules plate"><summary>Historique du combat</summary><ol class="battle-history"><li>${opening}</li>${game.history.map(historyEntry).join('')}</ol></details>
    ${game.phase !== 'end' ? '<details class="leave"><summary>Quitter ce combat</summary><button data-action="lobby">Terminer et revenir à la sélection</button></details>' : ''}`;
}

export function battleView(team, game, difficulty, benchOpen) {
  const title = head('Arène de combat', game ? turnLabel(game) :
    'Choisissez votre adversaire et donnez un ordre à chaque tour.');
  if (!team.length) return title + empty() + rules();
  return title + (game ? currentBattle(game, benchOpen) : lobby(team, difficulty)) + rules();
}
