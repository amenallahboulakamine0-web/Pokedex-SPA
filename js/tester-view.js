import { typesFrench } from './data.js';
import { state, teamLimit } from './state.js';
import { analyseTeam, suggestMember } from './analysis.js';
import { badges, sprite, head, empty, formatMultiplier } from './ui.js';

export const tester = {tab: 'defense', type: ''};
const memberNames = group => group.map(({member, rate}) => `${member.fr} (${formatMultiplier(rate)})`).join(', ') || '—';
const moveNames = group => group.map(({member, move}) => `${member.fr} · ${move.name}`).join(', ') || '—';
const safeCount = row => row.resist.length + row.immune.length;

function comparisonTable(rows, offense) {
  const headings = offense ? '<th>Capacités super efficaces</th>' : '<th>Vulnérables</th><th>Résistent</th><th>Immunisés</th>';
  const entries = rows.map(row => {
    const cells = offense ? [moveNames(row.attacks)] : [memberNames(row.weak), memberNames(row.resist), memberNames(row.immune)];
    return `<tr><th scope="row">${typesFrench[row.type]}</th>${cells.map(text => `<td>${text}</td>`).join('')}</tr>`;
  });
  return `<details class="matrix">
    <summary>Comparer les ${rows.length} types</summary>
    <table><thead><tr><th>Type</th>${headings}</tr></thead><tbody>${entries.join('')}</tbody></table>
  </details>`;
}

function matchReport(row, offense) {
  const type = typesFrench[row.type];
  if (offense) {
    const attacks = row.attacks.length ? moveNames(row.attacks) + '.' :
      'Aucune capacité équipée ne frappe cet adversaire de façon super efficace.';
    return `<h2>Attaquer un Pokémon ${type}</h2><p>${attacks}</p>
      <p>Cette couverture vaut pour un adversaire uniquement de type ${type}. Un second type peut modifier le résultat.</p>`;
  }
  const weak = row.weak.length ?
    `${memberNames(row.weak)} ${row.weak.length > 1 ? 'sont vulnérables' : 'est vulnérable'} à cette attaque.` :
    'Aucun membre ne subit de dégâts supplémentaires sur ce type d’attaque.';
  const relays = [];
  if (row.immune.length) relays.push(`Immunité · ${memberNames(row.immune)}. Ces Pokémon ne perdent aucun PV sur cette attaque.`);
  if (row.resist.length) relays.push(`Résistance · ${memberNames(row.resist)}. Ces Pokémon subissent des dégâts réduits.`);
  if (!relays.length) relays.push('Aucun membre ne résiste à cette attaque. Changer de Pokémon ne garantit pas de réduire les dégâts.');
  return `<h2>Recevoir une attaque ${type}</h2><p>${weak}</p>
    <div><strong>Relais défensifs</strong>${relays.map(text => `<p>${text}</p>`).join('')}</div>`;
}

function advice(team, row) {
  const type = typesFrench[row.type];
  const safeMembers = [...row.immune, ...row.resist].map(entry => entry.member);
  const counter = row.attacks.find(entry => safeMembers.includes(entry.member));
  if (counter) return `Essayez ${counter.member.fr} en relais sur cette attaque, puis ${counter.move.name} contre un adversaire de type ${type} pur.`;

  const suggestion = suggestMember(team, row.type);
  if (!suggestion) return 'Comparez les capacités des autres membres avant de choisir qui ouvre le combat.';
  const {member, rate, move} = suggestion;
  const action = team.length === teamLimit ? 'Envisagez un remplacement par' : 'Essayez d’ajouter';
  const defense = rate === 0 ? 'est immunisé' : 'résiste';
  return `${action} ${member.fr}. Ce Pokémon ${defense} face à cette attaque et peut riposter avec ${move.name},
    super efficace contre le type ${type} pur. <a href="#dex/${member.id}">Voir la fiche de ${member.fr}</a>`;
}

function testedParty(team) {
  return `<aside class="plate team-mini">
    <div class="panel-title"><h2>Équipe testée</h2><span class="counter">${team.length}/${teamLimit}</span></div>
    ${team.map(member => `<div>${sprite(member)}<strong>${member.fr}</strong>
      <span class="badges">${badges(member.types)}</span></div>`).join('')}
    <a href="#team">Modifier mon équipe</a>
  </aside>`;
}

export function testerView() {
  const title = head('Testeur d’équipe', 'Choisissez un type pour voir qui peut encaisser le coup ou riposter. Comme dans l’arène, les talents sont désactivés.');
  const team = state.team;
  if (!team.length) return title + empty();
  const rows = analyseTeam(team);
  const ranked = [...rows].sort((a, b) => b.weak.length - a.weak.length || safeCount(a) - safeCount(b));
  const selected = rows.find(row => row.type === tester.type) || ranked[0];
  const offense = tester.tab === 'offense';
  const shared = ranked.filter(row => row.weak.length >= 2).map(row => `${typesFrench[row.type]} (${row.weak.length})`);
  const gaps = rows.filter(row => !row.attacks.length).map(row => typesFrench[row.type]);
  const options = rows.map(row =>
    `<option value="${row.type}" ${row === selected ? 'selected' : ''}>${typesFrench[row.type]}</option>`);

  return title + `<div class="analyzer-layout">
    ${testedParty(team)}
    <section class="plate report">
      <div class="report-summary">
        <p><strong>Faiblesses partagées</strong>${shared.join(' · ') || 'Aucune'}</p>
        <p><strong>Couverture offensive manquante</strong>${gaps.join(' · ') || 'Aucun type pur'}</p>
      </div>
      <div class="report-controls">
        <div class="segmented">
          <button data-action="defense" aria-pressed="${!offense}">Défense</button>
          <button data-action="offense" aria-pressed="${offense}">Attaques</button>
        </div>
        <label>Étudier le type<select id="studyType">${options.join('')}</select></label>
      </div>
      ${matchReport(selected, offense)}
      <div class="try"><strong>À essayer</strong><p>${advice(team, selected)}</p></div>
      ${comparisonTable(rows, offense)}
      <div class="actions"><a class="button red" href="#battle">Passer à l’arène</a></div>
    </section>
  </div>`;
}
