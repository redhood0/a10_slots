'use strict';

(() => {
  const pick = items => items[Math.floor(Math.random() * items.length)];
  function shuffledDeck() {
    const ranks = ['A','2','3','4','5','6','7','8','9',pick(['10','J','Q','K'])];
    for (let i = ranks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
    }
    return ranks.map(rank => rank + pick('♠♥♦♣'));
  }

  function create() {
    return Array.from({length:4}, () => ({
      cards: [], deck: shuffledDeck(), limit: 21, status: 'active', reward: 0
    }));
  }

  const points = card => card[0] === 'A' ? 1 : Number(card.slice(0, -1)) || 10;
  const score = seat => seat.cards.reduce((sum, card) => sum + points(card), 0);

  function risk(seat) {
    const room = seat.limit - score(seat);
    const bad = seat.deck.filter(card => points(card) > room).length;
    return seat.deck.length ? Math.round(100 * bad / seat.deck.length) : 0;
  }

  function draw(seat) {
    if (seat.status !== 'active') return;
    const card = seat.deck.shift();
    if (card) seat.cards.push(card);
    const total = score(seat);
    if (total > seat.limit) seat.status = 'bust';
    else if (total === seat.limit || !seat.deck.length) seat.status = 'stand';
    return card;
  }

  function ai(seat, index, seats) {
    if (seat.status !== 'active' || !seat.deck.length) return 'stand';
    const total = score(seat);
    const danger = risk(seat);
    if (danger === 100) return 'stand';
    if (danger === 0) return 'hit';
    // A rival who has already stopped cannot go bust later.
    const trailing = seats.some((rival, i) =>
      i !== index && rival.status === 'stand' && score(rival) > total);
    const tolerance = [45, 40, 50, 45][index] + (trailing ? 15 : 0);
    return danger <= tolerance ? 'hit' : 'stand';
  }

  const rewards = [80, 20, 0, -100];
  function settle(seats) {
    const values = seats.map(seat => {
      const total = score(seat);
      return total > seat.limit ? -total : total;
    });
    const order = seats.map((_, i) => i).sort((a, b) => values[b] - values[a]);
    let rank = 0;
    order.forEach((i, position) => {
      if (position && values[i] !== values[order[position - 1]]) rank = position;
      seats[i].rank = rank + 1;
      seats[i].reward = rewards[rank];
    });
    return order;
  }

  const engine = { create, score, risk, draw, ai, settle };
  if (typeof window !== 'undefined') window.FourEngine = engine;
  if (typeof module !== 'undefined') module.exports = engine;
})();
