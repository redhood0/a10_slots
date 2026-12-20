'use strict';

(() => {
  const types = [
    { name: '高牌', base: 8, mult: 1 },
    { name: '对子', base: 16, mult: 2 },
    { name: '两对', base: 28, mult: 2 },
    { name: '三条', base: 32, mult: 3 },
    { name: '顺子', base: 40, mult: 4 },
    { name: '同花', base: 50, mult: 4 },
    { name: '葫芦', base: 60, mult: 5 },
    { name: '四条', base: 80, mult: 6 },
    { name: '同花顺', base: 100, mult: 8 }
  ];
  const [high, pair, twoPair, trips, straight, flush, house, quads, straightFlush] = types;

  function evaluate(cards) {
    if (cards.length < 1 || cards.length > 5) throw new RangeError('请选择 1 至 5 张牌');
    const counts = new Map();
    for (const { rank } of cards) counts.set(rank, (counts.get(rank) || 0) + 1);
    const ranks = [...counts.keys()].sort((a, b) => a - b);
    const suited = cards.length === 5 && cards.every(card => card.suit === cards[0].suit);
    const run = ranks.length === 5 && (ranks[4] - ranks[0] === 4 ||
      (ranks[4] === 14 && ranks[3] === 5 && ranks[0] === 2));
    if (run || suited) {
      const type = run && suited ? straightFlush : run ? straight : flush;
      return { ...type, scoring: cards.slice() };
    }

    // Filtering the original selection keeps the animation order and card identities.
    const matches = cards.filter(card => counts.get(card.rank) > 1);
    if (!matches.length) {
      return { ...high, scoring: cards.filter(card => card.rank === ranks[ranks.length - 1]) };
    }
    const largest = Math.max(...counts.values());
    let type = pair;
    if (largest === 4) type = quads;
    else if (largest === 3) type = matches.length === 5 ? house : trips;
    else if (matches.length === 4) type = twoPair;
    return { ...type, scoring: matches };
  }

  const engine = { types, evaluate };
  if (typeof window !== 'undefined') window.MuseumHands = engine;
  if (typeof module !== 'undefined') module.exports = engine;
})();
