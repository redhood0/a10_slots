'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { create, draw, score, risk, ai, settle } = require('../four-engine.js');

function turn(seats, playerChoice) {
  const actions = seats.map((seat, i) => i ? ai(seat, i, seats) : playerChoice);
  seats.forEach((seat, i) => {
    if (seat.status !== 'active') return;
    if (actions[i] === 'hit') draw(seat);
    else seat.status = 'stand';
  });
}

test('each seat gets its own shuffled pile with exactly one card worth each of 1 to 10', () => {
  const orders = Array.from({ length: 4 }, () => new Set());
  for (let round = 0; round < 12; round++) {
    const seats = create();
    assert.equal(seats.length, 4);
    assert.equal(new Set(seats.map(s => s.deck)).size, 4);
    seats.forEach((seat, i) => {
      assert.equal(seat.limit, 21);
      assert.equal(seat.status, 'active');
      assert.deepEqual(seat.cards, []);
      const values = seat.deck.map(card => score({ cards: [card] }));
      orders[i].add(values.join(','));
      assert.deepEqual(values.sort((a, b) => a - b), [1,2,3,4,5,6,7,8,9,10]);
    });
  }
  orders.forEach(order => assert.ok(order.size > 1));
  for (const rank of ['10', 'J', 'Q', 'K']) {
    assert.equal(score({ cards: [rank + '♥'] }), 10);
  }
  assert.equal(score({ cards: ['A♠'] }), 1);
});

test('risk counts only remaining cards that would exceed 21 and rounds to a percentage', () => {
  const [seat] = create();
  seat.deck = ['K♠','6♥','4♣','A♥','2♣','3♠','5♦','7♥','8♦','9♠'];
  draw(seat);
  assert.equal(risk(seat), 0);
  draw(seat);
  assert.equal(score(seat), 16);
  assert.equal(risk(seat), 38); // 7, 8 and 9 bust, 5 is safe.
  draw(seat);
  assert.equal(score(seat), 20);
  assert.equal(risk(seat), 86);
});

test('21 automatically stands and a bust ends play for every seat', () => {
  for (const [last, status, total] of [['2♥','stand',21], ['3♠','bust',22]]) {
    for (const seat of create()) {
      seat.deck = ['Q♠','9♦',last,'A♣'];
      draw(seat);
      draw(seat);
      assert.equal(seat.status, 'active');
      assert.equal(draw(seat), last);
      assert.equal(score(seat), total);
      assert.equal(seat.status, status);
      assert.equal(draw(seat), undefined);
      assert.deepEqual(seat.deck, ['A♣']);
    }
  }
});

test('a voluntary stop preserves the hand and a bust ranks below any valid hand', () => {
  const seats = create();
  seats[0].cards = ['4♥','7♣'];
  seats[1].cards = ['K♦','9♥','3♦'];
  seats[2].cards = ['9♠','8♥'];
  seats[3].cards = ['J♠','8♣','3♥'];
  seats[1].status = 'bust';
  seats[2].status = seats[3].status = 'stand';
  turn(seats, 'stand');
  assert.equal(draw(seats[0]), undefined);
  assert.deepEqual(seats[0].cards, ['4♥','7♣']);
  assert.deepEqual(settle(seats), [3,2,0,1]);
  assert.deepEqual(seats.map(s => s.rank), [3,4,2,1]);
  assert.deepEqual(seats.map(s => s.reward), [0,-100,20,80]);
  for (const seat of seats) {
    assert.equal('hp' in seat, false);
    assert.equal('loss' in seat, false);
  }
});

test('tied winners share the top reward and skip the next place', () => {
  const seats = create();
  seats[0].cards = ['K♥','9♣','2♠'];
  seats[1].cards = ['8♥','6♣','7♦'];
  seats[2].cards = ['7♠','9♦'];
  seats[3].cards = ['Q♥','8♣'];
  seats.forEach(s => { s.status = 'stand'; });
  assert.deepEqual(settle(seats), [0,1,3,2]);
  assert.deepEqual(seats.map(s => s.rank), [1,1,4,3]);
  assert.deepEqual(seats.map(s => s.reward), [80,80,-100,0]);
  const saved = JSON.parse(JSON.stringify(seats));
  assert.deepEqual(settle(saved), [0,1,3,2]);
  assert.deepEqual(saved, seats);
});

test('exhausting a pile ends the turn', () => {
  const [seat] = create();
  seat.deck = ['A♥'];
  assert.equal(draw(seat), 'A♥');
  assert.equal(seat.status, 'stand');
  assert.equal(risk(seat), 0);
  assert.equal(draw(seat), undefined);
});

test('randomized rounds finish without duplicating or losing cards', () => {
  for (let round = 0; round < 200; round++) {
    const seats = create();
    const decks = seats.map(s => s.deck.slice());
    seats.forEach(draw);
    assert.ok(seats.every(s => s.cards.length === 1 && s.deck.length === 9));
    for (let step = 0; step < 10 && seats.some(s => s.status === 'active'); step++) {
      for (const seat of seats) {
        const chance = risk(seat);
        assert.ok(Number.isInteger(chance) && chance >= 0 && chance <= 100);
      }
      turn(seats, ai(seats[0], 0, seats));
    }
    seats.forEach((s, i) => {
      assert.ok(s.status === 'stand' || s.status === 'bust');
      assert.equal(s.status === 'bust', score(s) > 21);
      assert.deepEqual([...s.cards, ...s.deck], decks[i]);
    });
    const order = settle(seats);
    assert.deepEqual([...order].sort(), [0,1,2,3]);
    for (const i of order) {
      const rank = order.findIndex(j => score(seats[j]) === score(seats[i]));
      assert.equal(seats[i].rank, rank + 1);
      assert.equal(seats[i].reward, [80,20,0,-100][rank]);
    }
  }
});
