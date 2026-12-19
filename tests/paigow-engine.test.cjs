'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { tiles, deal, hand, splits, recommend, settle } = require('../paigow-engine.js');

test('deal eight distinct physical tiles from the 32-tile set', () => {
  assert.equal(tiles.length, 32);
  for (let i = 0; i < 100; i++) {
    const ids = deal();
    assert.equal(ids.length, 8);
    assert.equal(new Set(ids).size, 8);
    assert.ok(ids.every(id => Number.isInteger(id) && tiles[id]));
  }
});

test('all pairs outrank kings, bars and ordinary nine points', () => {
  const pairs = Array.from({length: 16}, (_, i) => hand(i * 2, i * 2 + 1));
  assert.equal(pairs[0].label, '至尊宝');
  const special = [hand(2,24), hand(4,25), hand(2,6), hand(4,26), hand(2,28)];
  assert.deepEqual(special.map(h => h.label), ['天王','地王','天杠','地杠','9 点']);
  const ordered = [...pairs, ...special];
  for (let i = 1; i < ordered.length; i++) assert.ok(ordered[i-1].rank > ordered[i].rank);
});

test('wild tiles maximize points, high tile breaks ties except at zero', () => {
  for (const wild of [0,1]) {
    assert.equal(hand(wild,2).label, '8 点');
    assert.equal(hand(wild,12).label, '9 点');
  }
  assert.ok(hand(2,28).rank > hand(4,28).rank);
  assert.equal(hand(10,18).rank, 0);
  assert.equal(hand(12,14).rank, 0);
  for (let a = 0; a < 32; a++) {
    for (let b = 0; b < a; b++) assert.equal(hand(a,b).rank, hand(b,a).rank);
  }
});

test('three distinct splits preserve tiles and put the weaker hand first', () => {
  const options = splits([2,3,4,5]);
  assert.equal(options.length, 3);
  const keys = options.map(pair => {
    assert.ok(pair[0].rank <= pair[1].rank);
    assert.deepEqual(pair.flatMap(h => h.tiles).sort(), [2,3,4,5]);
    return pair.map(h => [...h.tiles].sort().join(',')).sort().join('/');
  });
  assert.equal(new Set(keys).size, 3);
  assert.equal(recommend(options), 0);
  assert.equal(recommend(options.reverse()), 2);
});

test('ties go to the bank and a split result pushes', () => {
  const bank = [hand(6,7), hand(2,3)];
  assert.equal(settle([hand(4,5), hand(0,1)], bank), 1);
  assert.equal(settle([hand(8,9), hand(0,1)], bank), 0);
  assert.equal(settle(bank, bank), -1);
  assert.equal(settle([hand(8,9), hand(4,5)], bank), -1);
});
