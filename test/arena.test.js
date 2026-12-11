import test from 'node:test';
import assert from 'node:assert/strict';
import { byId } from '../js/data.js';
import { analyseTeam } from '../js/analysis.js';
import { chooseAiAction } from '../js/ai.js';
import { startBattle, playTurn, opponentsFor } from '../js/battle.js';
import { active, damage, legalMoves } from '../js/combat-rules.js';
import { loadTeam } from '../js/state.js';

const party = (...ids) => ids.map(id => byId.get(id));

test('the SPA save and the older full-Pokémon save both retain their original order', () => {
  const storage = new Map();
  const read = key => storage.get(key) ?? null;
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {value: {getItem: read}, configurable: true});
  try {
    storage.set('team', JSON.stringify([{id: 6, name: 'charizard', types: []}, {id: 25, name: 'pikachu'}]));
    assert.deepEqual(loadTeam(), party(6, 25));
    storage.set('pokemon_team', JSON.stringify([{id: 81, name: 'magnemite', image: 'old.png'}, {id: 6, name: 'charizard'}]));
    assert.deepEqual(loadTeam(), party(81, 6));
    storage.set('pokemon_team', '[]');
    assert.deepEqual(loadTeam(), []);
    storage.set('pokemon_team', 'corrupted json');
    assert.deepEqual(loadTeam(), party(6, 25));
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

test('Ground in the tester agrees with an actual Normal battle turn after a switch', () => {
  const team = party(74, 6);
  const ground = analyseTeam(team).find(row => row.type === 'ground');
  assert.equal(ground.weak.find(entry => entry.member.id === 74).rate, 2);
  assert.equal(ground.immune.find(entry => entry.member.id === 6).rate, 0);

  const game = startBattle(team, 'normal');
  assert.equal(active(game.ai).species.fr, 'Sabelette');
  assert.deepEqual(chooseAiAction(game), {kind: 'move', id: 'earthquake'});
  const incoming = game.player.team[1];
  const before = incoming.hp;
  assert.ok(playTurn(game, {kind: 'switch', index: 1}));
  assert.equal(active(game.player), incoming);
  assert.equal(incoming.hp, before);
  const [sendOut, attack] = game.history.at(-1).events;
  assert.equal(sendOut.kind, 'switch');
  assert.equal(attack.move.id, 'earthquake');
  assert.equal(attack.fighter.species, incoming.species);
  assert.equal(attack.outcome, 'immune');
  assert.equal(attack.lost, 0);
  assert.equal(attack.fighter.hp, before);
});

test('all three levels resolve the same Earthquake against immune and neutral switch-ins', () => {
  const neutralDamage = [];
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const game = startBattle(party(74, 6, 7), difficulty, party(27, 21, 19));
    // Sabelette is the last opponent standing, with PP only for Séisme.
    for (const reserve of game.ai.team.slice(1)) reserve.hp = 0;
    const sandshrew = active(game.ai);
    for (const move of sandshrew.species.moves) {
      if (move.id !== 'earthquake') sandshrew.pp[move.id] = 0;
    }
    assert.deepEqual(legalMoves(sandshrew).map(move => move.id), ['earthquake']);

    const [, charizard, squirtle] = game.player.team;
    assert.ok(playTurn(game, {kind: 'switch', index: 1}));
    assert.equal(charizard.hp, charizard.maxHp);
    assert.ok(playTurn(game, {kind: 'switch', index: 2}));
    neutralDamage.push(squirtle.maxHp - squirtle.hp);
  }
  const [easy, normal, hard] = neutralDamage;
  assert.ok(easy > 0);
  assert.equal(normal, easy);
  assert.equal(hard, easy);
});

test('offensive coverage names real equipped moves and excludes typeless Lutte', () => {
  const team = party(81, 6, 25);
  const report = analyseTeam(team);
  assert.equal(report.find(row => row.type === 'ground').attacks.length, 0);
  const water = report.find(row => row.type === 'water');
  assert.ok(water.attacks.some(({member, move}) => member.id === 25 && move.id === 'thunderbolt'));
  assert.ok(water.attacks.every(({member, move}) => member.moves.includes(move)));
  assert.ok(analyseTeam(party(132)).every(row => !row.attacks.length));
});

test('levels change decisions, with the same move set and damage', () => {
  const team = party(6);
  const opponents = party(1, 9);
  const game = startBattle(team, 'easy', opponents);
  const available = legalMoves(active(game.ai));
  assert.equal(chooseAiAction(game, () => 0).id, available[0].id);
  const firstHit = damage(active(game.ai), available[0], active(game.player));
  game.difficulty = 'normal';
  const normal = chooseAiAction(game, () => 0);
  assert.equal(normal.id, 'sludge-bomb');
  game.difficulty = 'hard';
  assert.deepEqual(chooseAiAction(game), {kind: 'switch', index: 1});
  assert.equal(damage(active(game.ai), available[0], active(game.player)), firstHit);
});

test('all levels finish and an illegal switch takes no turn', () => {
  const team = party(81, 6, 25);
  const roster = opponentsFor(team);
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const game = startBattle(team, difficulty);
    assert.deepEqual(game.ai.team.map(member => member.species), roster);
    assert.equal(playTurn(game, {kind: 'switch', index: 0}), false);
    assert.equal(game.turn, 1);
    for (let turns = 0; turns < 250 && game.phase !== 'end'; turns++) {
      if (game.phase === 'replace') {
        const previousTurn = game.turn;
        const index = game.player.team.findIndex(member => member.hp > 0);
        assert.ok(playTurn(game, {kind: 'switch', index}));
        assert.equal(game.turn, previousTurn);
      } else {
        const fighter = active(game.player);
        const best = legalMoves(fighter).reduce((a, b) =>
          damage(fighter, b, active(game.ai)) > damage(fighter, a, active(game.ai)) ? b : a);
        assert.ok(playTurn(game, {kind: 'move', id: best.id}, () => 0.21));
      }
    }
    assert.equal(game.phase, 'end', difficulty);
    assert.ok(['player', 'ai', 'draw'].includes(game.winner));
  }
});

test('spent moves give way to typeless Struggle with recoil, including a final draw', () => {
  const game = startBattle(party(132), 'easy', party(92));
  const self = active(game.player);
  const foe = active(game.ai);
  assert.equal(legalMoves(self)[0].id, 'struggle');
  foe.pp = Object.fromEntries(foe.species.moves.map(move => [move.id, 0]));
  const fallback = legalMoves(foe)[0];
  assert.ok(fallback.fallback);
  assert.ok(damage(self, fallback, foe) > 0, 'typeless damage also reaches a Ghost');
  self.hp = 1;
  foe.hp = 1;
  assert.ok(playTurn(game, {kind:'move', id:'struggle'}));
  assert.equal(game.winner, 'draw');
});

test('a move’s accuracy controls both sides; a miss spends PP and leaves HP intact', () => {
  for (const side of ['ai', 'player']) {
    for (const [roll, outcome] of [[0.749, 'hit'], [0.75, 'miss']]) {
      const pikachu = party(25);
      const target = party(143);
      const game = side === 'player' ? startBattle(pikachu, 'easy', target) : startBattle(target, 'easy', pikachu);
      const actor = active(game[side]);
      for (const move of actor.species.moves) {
        if (move.id !== 'slam') actor.pp[move.id] = 0;
      }
      const defender = active(side === 'player' ? game.ai : game.player);
      const before = defender.hp;
      const playerMove = side === 'player' ? 'slam' : legalMoves(defender)[0].id;
      assert.ok(playTurn(game, {kind: 'move', id: playerMove}, () => roll));
      const event = game.history[0].events.find(event => event.kind === 'attack' && event.side === side);
      assert.equal(event.outcome, outcome);
      assert.equal(event.move.accuracy, 75);
      assert.equal(actor.pp.slam, 4);
      assert.equal(event.fighter.hp, before - event.lost);
      assert.equal(defender.hp, event.fighter.hp);
      assert.equal(event.lost > 0, outcome === 'hit');
    }
  }
});

test('the replay keeps the KO and the replacement as two separate field states', () => {
  const game = startBattle(party(25), 'normal', party(7, 9));
  active(game.ai).hp = 1;
  assert.ok(playTurn(game, {kind: 'move', id: 'thunderbolt'}));
  const [hit, replacement] = game.history[0].events;
  assert.equal(hit.outcome, 'hit');
  assert.equal(hit.fighter.hp, 0);
  assert.equal(hit.fighter.remaining, 1);
  assert.equal(hit.fighter.species.id, 7);
  assert.equal(replacement.kind, 'switch');
  assert.equal(replacement.fighter.species.id, 9);
  active(game.ai).hp = 1;
  assert.equal(replacement.fighter.hp, replacement.fighter.maxHp);
});
