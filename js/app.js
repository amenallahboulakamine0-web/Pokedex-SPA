import { byId } from './data.js';
import { state, teamLimit, listenToTeam } from './state.js';
import { dex, homeView, paintDex, selectInDex } from './dex-view.js';
import { teamView } from './party-view.js';
import { tester, testerView } from './tester-view.js';
import { showDetails } from './detail-view.js';
import { startBattle, playTurn } from './battle.js';
import { battleView, finishTurn } from './battle-view.js';
import { playBattleEvents } from './battle-animation.js';

const main = document.querySelector('#app-view');
const dialog = document.querySelector('#statsModal');
const feedback = document.querySelector('#feedback');
const themeToggle = document.querySelector('#themeToggle');
let page = 'home';
let game = null;
let difficulty = 'normal';
let benchOpen = false;
let feedbackTimer;
let playback = null;

function announce(message) {
  feedback.textContent = message;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { feedback.textContent = ''; }, 4500);
}

function renderPage() {
  playback?.abort();
  playback = null;
  document.querySelector('#team-count').textContent = `${state.team.length}/${teamLimit}`;
  document.querySelectorAll('nav [data-page]').forEach(link => {
    if (link.dataset.page === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (page === 'home') {
    main.innerHTML = homeView();
    main.querySelector('#searchInput').value = dex.query;
    main.querySelector('#typeFilter').value = dex.type;
    paintDex();
  } else if (page === 'team') {
    main.innerHTML = teamView();
  } else if (page === 'tester') {
    main.innerHTML = testerView();
  } else {
    main.innerHTML = battleView(state.team, game, difficulty, benchOpen);
  }
  document.title = main.querySelector('h1').textContent + ' · Pokédex Arena';
}

function route(event) {
  const [name, id] = location.hash.slice(1).split('/');
  page = ['team','tester','battle'].includes(name) ? name : 'home';
  if (name === 'dex' && byId.has(Number(id))) selectInDex(byId.get(Number(id)));
  if (dialog.open) dialog.close();
  renderPage();
  if (event) {
    main.focus({preventScroll:true});
    window.scrollTo(0, 0);
  }
}

function teamChanged(message) {
  game = null;
  benchOpen = false;
  const saved = state.persist();
  renderPage();
  announce(saved ? message : message + ' Le stockage est indisponible sur ce navigateur.');
}

function updateRoster(action, member) {
  switch (action) {
    case 'starter':
      if (state.team.length) return;
      [1, 4, 7].forEach(id => state.add(byId.get(id)));
      teamChanged('Bulbizarre, Salamèche et Carapuce rejoignent votre équipe.');
      break;
    case 'add':
      if (state.add(member)) teamChanged(member.fr + ' rejoint votre équipe.');
      break;
    case 'remove':
      state.remove(member.id);
      teamChanged(member.fr + ' quitte votre équipe.');
      break;
    case 'lead':
      state.remove(member.id);
      state.team.unshift(member);
      teamChanged(member.fr + ' passe en tête.');
      break;
  }
}

async function handleBattle(button) {
  const action = button.dataset.action;
  if (playback && action !== 'lobby') return;
  if (action === 'start') {
    game = startBattle(state.team, difficulty);
  } else if (action === 'lobby') {
    game = null;
  } else if (action === 'bench') {
    benchOpen = !benchOpen;
    renderPage();
    document.querySelector('#battle-prompt')?.focus({preventScroll:true});
    return;
  } else {
    const order = action === 'switch' ? {kind:'switch', index:Number(button.dataset.index)} :
      {kind:'move', id:button.dataset.move};
    if (!game || !playTurn(game, order)) return;
    playback = new AbortController();
    const {signal} = playback;
    const controlsHadFocus = main.querySelector('.commands').contains(document.activeElement);
    await playBattleEvents(main, game.history.at(-1).events, signal);
    if (signal.aborted) return;
    // Leave keyboard focus alone if the player moved into the journal during playback.
    const focusCommands = controlsHadFocus && (document.activeElement === document.body ||
      main.querySelector('.commands').contains(document.activeElement));
    playback = null;
    benchOpen = false;
    finishTurn(main, game);
    if (focusCommands) main.querySelector('#battle-prompt')?.focus({preventScroll: true});
    return;
  }
  benchOpen = false;
  renderPage();
  document.querySelector('#battle-prompt')?.focus({preventScroll:true});
}

function handleDex(action, member) {
  if (action === 'clear') {
    dex.query = ''; dex.type = ''; dex.page = 0;
    renderPage();
    document.querySelector('#searchInput').focus();
    return;
  }
  if (action === 'select') dex.selected = member;
  else dex.page += action === 'next' ? 1 : -1;
  paintDex(action !== 'select');
  const compact = matchMedia('(max-width: 760px)').matches;
  if (compact && action === 'select') document.querySelector('#selected-name').focus();
  else if (action === 'select') main.querySelector('[aria-pressed="true"][data-action="select"]')?.focus({preventScroll:true});
  else main.querySelector('.dex-row')?.focus({preventScroll:true});
}

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  const member = byId.get(Number(button.dataset.id));
  if (action === 'find') return main.querySelector('#searchInput').focus();
  if (action === 'detail' || action === 'evolution') return showDetails(member);
  if (['add','remove','lead','starter'].includes(action)) return updateRoster(action, member);
  if (['select','next','prev','clear'].includes(action)) return handleDex(action, member);
  if (['offense','defense'].includes(action)) {
    tester.tab = action;
    renderPage();
    main.querySelector(`[data-action="${action}"]`).focus({preventScroll:true});
    return;
  }
  handleBattle(button);
});

main.addEventListener('input', event => {
  if (event.target.id !== 'searchInput') return;
  dex.query = event.target.value;
  dex.page = 0;
  paintDex(true);
});

main.addEventListener('change', event => {
  if (event.target.id === 'typeFilter') {
    dex.type = event.target.value;
    dex.page = 0;
    paintDex(true);
  } else if (event.target.id === 'studyType') {
    tester.type = event.target.value;
    renderPage();
    main.querySelector('#studyType').focus({preventScroll:true});
  } else if (event.target.name === 'difficulty') {
    difficulty = event.target.value;
  }
});

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const label = theme === 'dark' ? 'Écran clair' : 'Écran sombre';
  themeToggle.textContent = label;
  themeToggle.setAttribute('aria-label', label);
}
try { setTheme(localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'); } catch { setTheme('light'); }
themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(theme);
  try { localStorage.setItem('theme', theme); } catch { /* The theme still applies for this visit. */ }
});

document.querySelector('#closeStats').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
listenToTeam(() => { game = null; benchOpen = false; renderPage(); });
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
window.addEventListener('hashchange', route);
route();
