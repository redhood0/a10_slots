'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { types, evaluate } = require('../museum-hands.js');

function hand(ranks, suited = false) {
  return Object.freeze(ranks.map((rank, id) => Object.freeze({ id, rank, suit: suited ? 0 : id % 4 })));
}

test('the nine hands are ordered by strength and score only their contributing cards', () => {
  const cases = [
    ['高牌', 8, 1, [4, 14, 2, 8, 10], [1]],
    ['对子', 16, 2, [14, 6, 12, 6, 10], [1, 3]],
    ['两对', 28, 2, [7, 3, 14, 7, 3], [0, 1, 3, 4]],
    ['三条', 32, 3, [13, 5, 5, 14, 5], [1, 2, 4]],
    ['顺子', 40, 4, [9, 8, 10, 6, 7], [0, 1, 2, 3, 4]],
    ['同花', 50, 4, [8, 5, 6, 2, 7], [0, 1, 2, 3, 4]],
    ['葫芦', 60, 5, [4, 5, 5, 4, 5], [0, 1, 2, 3, 4]],
    ['四条', 80, 6, [14, 3, 3, 3, 3], [1, 2, 3, 4]],
    ['同花顺', 100, 8, [14, 2, 5, 4, 3], [0, 1, 2, 3, 4]]
  ];
  assert.equal(types.length, cases.length);
  cases.forEach(([name, base, mult, ranks, ids], index) => {
    const cards = hand(ranks, name.startsWith('同花'));
    const { scoring, ...type } = evaluate(cards);
    assert.deepEqual(type, { name, base, mult });
    assert.deepEqual(type, types[index]);
    assert.equal(scoring.length, ids.length);
    ids.forEach((id, i) => assert.equal(scoring[i], cards[id]));
  });
});

test('ace may end either side of a straight, but does not wrap around', () => {
  assert.equal(evaluate(hand([14, 3, 2, 5, 4])).name, '顺子');
  assert.equal(evaluate(hand([10, 13, 11, 14, 12])).name, '顺子');
  assert.equal(evaluate(hand([13, 14, 2, 3, 4])).name, '高牌');
  assert.equal(evaluate(hand([2, 3, 4, 4, 6])).name, '对子');
});

test('short plays allow matches, but straights and flushes need five cards', () => {
  assert.equal(evaluate(hand([2])).name, '高牌');
  assert.equal(evaluate(hand([9, 9])).name, '对子');
  assert.equal(evaluate(hand([9, 9, 9])).name, '三条');
  assert.equal(evaluate(hand([9, 9, 9, 9])).name, '四条');
  assert.equal(evaluate(hand([2, 3, 4, 5], true)).name, '高牌');
  assert.throws(() => evaluate([]), RangeError);
  assert.throws(() => evaluate(hand([2, 3, 4, 5, 6, 7])), RangeError);
});
