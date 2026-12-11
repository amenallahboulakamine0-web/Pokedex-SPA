import test from 'node:test';
import assert from 'node:assert/strict';
import { byId, pokemon } from '../js/data.js';
import { createPlayer, editTeam, openPack, advanceReveal, putAwayPack } from '../js/collection.js';
import { arenaPackSize, drawPack, rarities, rarityOf, starterSlots } from '../js/pack-rules.js';

test('a starter draws one distinct playable partner per advertised group', () => {
  for (const roll of [0, .25, .5, .99]) {
    const cards = drawPack(true, () => roll);
    assert.deepEqual(cards.map(member => member.id), starterSlots.map(slot => slot.ids[Math.floor(roll * slot.ids.length)]));
    assert.equal(new Set(cards).size, cards.length);
    assert.ok(cards.every(member => member.moves.length));
  }
});

test('the published odds select the advertised rarity at each boundary, and cover the whole dex', () => {
  assert.equal(rarities.reduce((sum, tier) => sum + tier.percent, 0), 100);
  assert.ok(pokemon.every(member => rarities.includes(rarityOf(member))));
  let bottom = 0;
  for (const tier of rarities) {
    for (const roll of [bottom / 100, (bottom + tier.percent - .01) / 100]) {
      let call = 0;
      const cards = drawPack(false, () => call++ % 2 === 0 ? roll : 0);
      assert.equal(cards.length, arenaPackSize);
      assert.ok(cards.every(member => rarityOf(member) === tier));
    }
    bottom += tier.percent;
  }
});

test('a saved pack resumes the same new/duplicate flags and ignores stale open, next and close commands', () => {
  const player = createPlayer([byId.get(1)]);
  assert.ok(openPack(player, 0, () => 0));
  const saved = structuredClone(player);
  assert.deepEqual(saved.pack.cards.map(c => c.isNew), [false, true, true]);
  assert.equal(saved.copies[1], 2);
  assert.equal(openPack(saved, 0), false);
  assert.ok(advanceReveal(saved, 1, 0));
  assert.equal(advanceReveal(saved, 1, 0), false);
  assert.equal(putAwayPack(saved, 1), false);
  assert.ok(advanceReveal(saved, 1, 1, true));
  assert.ok(putAwayPack(saved, 1));
  assert.equal(openPack(saved, 0), false);
  assert.equal(openPack(saved, 1), false);
});

test('duplicates in the same Arena pack are counted once per card', () => {
  const player = createPlayer([]);
  player.opened = 1;
  player.boosters = 1;
  assert.ok(openPack(player, 1, () => 0));
  assert.deepEqual(player.pack.cards.map(c => c.isNew), [true, false, false]);
  assert.equal(player.copies[1], 3);
  assert.equal(player.boosters, 0);
});

test('a migrated full team keeps its order and replacing a member preserves both collection counts', () => {
  const ids = [25, 6, 9, 94, 149, 143];
  const player = createPlayer(ids.map(id => byId.get(id)));
  assert.deepEqual(player.team, ids);
  assert.equal(player.boosters, 1, 'the first collection goal counts migrated species');
  assert.equal(editTeam(player, 'add', 1), false);
  openPack(player, 0, () => 0);
  assert.equal(editTeam(player, 'add', 1), false);
  assert.ok(editTeam(player, 'replace', 1, 9));
  assert.deepEqual(player.team, [25, 6, 1, 94, 149, 143]);
  assert.equal(player.copies[9], 1);
  assert.equal(player.copies[1], 1);
  assert.equal(editTeam(player, 'replace', 1, 6), false);
});

test('crossing six distinct species pays the objective once', () => {
  const player = createPlayer([25, 6, 9, 94].map(id => byId.get(id)));
  assert.ok(openPack(player, 0, () => 0));
  assert.equal(player.pack.bonus, 1);
  assert.equal(player.boosters, 1);
  advanceReveal(player, 1, 0, true);
  putAwayPack(player, 1);
  openPack(player, 1, () => 0);
  assert.equal(player.pack.bonus, 0);
  assert.equal(player.boosters, 0);
});
