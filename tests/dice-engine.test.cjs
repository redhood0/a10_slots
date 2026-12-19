'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { roll, rollCup, sicbo, categories, scores, totals } = require('../dice-engine.js');

test('cup skills stack without changing the next roll', t => {
  t.mock.method(Math, 'random', () => 0);
  assert.deepEqual(rollCup(false, true), [6,1,1]);
  assert.deepEqual(rollCup(true, false), [1,1,1,1]);
  assert.deepEqual(rollCup(true, true), [6,1,1,1]);
  assert.deepEqual(rollCup(), [1,1,1]);
});

test('four dice pay once on the best three for each wager', () => {
  for (let i = 0; i < 6 ** 4; i++) {
    const dice = Array.from({length:4}, (_, j) => 1 + Math.floor(i / 6 ** j) % 6);
    for (const bet of ['small','big','triple','odd','even']) {
      const options = dice.map((_, k) => sicbo(dice.filter((_, j) => j !== k), bet, 100));
      const {excluded, ...result} = sicbo(dice, bet, 100);
      assert.deepEqual(result, options[excluded]);
      assert.equal(result.payout, Math.max(...options.map(o => o.payout)));
    }
  }
  assert.equal(sicbo([6,2,2,2], 'triple', 100).excluded, 0);
  assert.equal(sicbo([2,2,2,6], 'small', 100).excluded, 2);
});

test('each die uses its own draw and all six faces have equal intervals', t => {
  const draws = [0, 1/6, 2/6, 3/6, 4/6, 5/6, 1 - Number.EPSILON];
  t.mock.method(Math, 'random', () => draws.shift());
  assert.deepEqual(roll(0), []);
  assert.deepEqual(roll(7), [1, 2, 3, 4, 5, 6, 6]);
});

test('all 216 Sic Bo rolls settle one bet, with triples taking priority over size and parity', () => {
  const wins = { small: 0, big: 0, triple: 0, odd: 0, even: 0 };
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      for (let c = 1; c <= 6; c++) {
        const sum = a + b + c;
        const triple = new Set([a, b, c]).size === 1;
        const outcome = triple ? 'triple' : sum >= 11 ? 'big' : 'small';
        for (const choice of Object.keys(wins)) {
          const result = sicbo([a, b, c], choice, 10);
          const won = choice === outcome || (!triple && (
            (choice === 'odd' && sum % 2 === 1) || (choice === 'even' && sum % 2 === 0)
          ));
          const payout = won ? (triple ? 250 : 20) : 0;
          assert.deepEqual(result, { sum, outcome, won, net: payout - 10, payout });
          if (result.won) wins[choice]++;
        }
      }
    }
  }
  assert.deepEqual(wins, { small: 105, big: 105, triple: 6, odd: 105, even: 105 });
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

test('four ones and a three score seven in four of a kind, four in ones', () => {
  const hand = scores([1,1,1,1,3]);
  assert.equal(hand.four, 7);
  assert.equal(hand.ones, 4);
});

test('two recorded categories finish the game, including a zero', () => {
  assert.deepEqual(totals({}), {total:0, filled:0, over:false});
  assert.deepEqual(totals({four:7}), {total:7, filled:1, over:false});
  assert.deepEqual(totals({four:7, ones:0}), {total:7, filled:2, over:true});
  assert.deepEqual(totals({four:25, ones:4}), {total:29, filled:2, over:true});
});

test('yacht pays back stake plus equal profit at the target, and nothing below it', () => {
  const { yachtTarget, multipliers, yachtBet } = require('../dice-engine.js');
  assert.equal(yachtTarget, 48);
  assert.deepEqual(multipliers, [1, 2, 5, 10, 20]);
  for (const multiplier of multipliers) {
    const stake = 100 * multiplier;
    assert.deepEqual(yachtBet(multiplier, 47), { stake, net: -stake, payout: 0 });
    assert.deepEqual(yachtBet(multiplier, 48), { stake, net: stake, payout: 2 * stake });
  }
  assert.equal(yachtBet(undefined, 60).payout, 0);
});
