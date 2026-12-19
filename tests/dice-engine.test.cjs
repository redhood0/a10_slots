'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { roll, sicbo, categories, scores, totals } = require('../dice-engine.js');

test('each die uses its own draw and all six faces have equal intervals', t => {
  const draws = [0, 1/6, 2/6, 3/6, 4/6, 5/6, 1 - Number.EPSILON];
  t.mock.method(Math, 'random', () => draws.shift());
  assert.deepEqual(roll(0), []);
  assert.deepEqual(roll(7), [1, 2, 3, 4, 5, 6, 6]);
});

test('all 216 Sic Bo rolls settle one bet, with triples taking priority over size', () => {
  const wins = { small: 0, big: 0, triple: 0 };
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      for (let c = 1; c <= 6; c++) {
        const sum = a + b + c;
        const triple = new Set([a, b, c]).size === 1;
        const outcome = triple ? 'triple' : sum >= 11 ? 'big' : 'small';
        for (const choice of Object.keys(wins)) {
          const result = sicbo([a, b, c], choice, 10);
          const won = choice === outcome;
          const payout = won ? (triple ? 250 : 20) : 0;
          assert.deepEqual(result, { sum, outcome, won, net: payout - 10, payout });
          if (result.won) wins[choice]++;
        }
      }
    }
  }
  assert.deepEqual(wins, { small: 105, big: 105, triple: 6 });
});

test('score sheet lists all twelve categories and scores matching faces without moving dice', () => {
  const ids = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes',
    'choice', 'four', 'house', 'smallStraight', 'largeStraight', 'yacht'];
  assert.deepEqual(categories.map(c => c.id), ids);
  assert.ok(categories.every(c => c.label && c.description));
  assert.deepEqual(scores(Object.freeze([5, 3, 5, 3, 5])), {
    ones: 0, twos: 0, threes: 6, fours: 0, fives: 15, sixes: 0,
    choice: 21, four: 0, house: 21, smallStraight: 0, largeStraight: 0, yacht: 0
  });
});

test('four of a kind counts the fifth die and five of a kind also qualifies for a house', () => {
  const four = scores([4, 4, 2, 4, 4]);
  assert.equal(four.four, 18);
  assert.equal(four.house, 0);
  assert.equal(four.yacht, 0);
  assert.equal(scores([3, 3, 3, 2, 4]).house, 0);
  const yacht = scores([6, 6, 6, 6, 6]);
  assert.equal(yacht.four, 30);
  assert.equal(yacht.house, 30);
  assert.equal(yacht.yacht, 50);
});

test('straights ignore order and duplicates, and five consecutive faces score either straight', () => {
  for (const dice of [[4, 1, 3, 2, 2], [5, 3, 4, 2, 4], [3, 4, 1, 5, 6]]) {
    assert.equal(scores(dice).smallStraight, 15);
    assert.equal(scores(dice).largeStraight, 0);
  }
  for (const dice of [[1, 2, 3, 4, 5], [6, 2, 5, 4, 3]]) {
    assert.equal(scores(dice).smallStraight, 15);
    assert.equal(scores(dice).largeStraight, 30);
  }
  assert.equal(scores([1, 2, 4, 5, 6]).smallStraight, 0);
});

test('filled zeroes count and the 35-point bonus depends only on the six face scores', () => {
  assert.deepEqual(totals({}), { upper: 0, bonus: 0, total: 0, filled: 0 });
  const sheet = { ones: 2, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18, yacht: 50, house: 0 };
  assert.deepEqual(totals(sheet), { upper: 62, bonus: 0, total: 112, filled: 8 });
  assert.deepEqual(totals({ ...sheet, ones: 3 }), { upper: 63, bonus: 35, total: 148, filled: 8 });
  assert.deepEqual(totals({ ...sheet, ones: 5 }), { upper: 65, bonus: 35, total: 150, filled: 8 });
});
