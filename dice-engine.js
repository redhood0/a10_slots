'use strict';

(() => {
  const rounds = 2;
  const faces = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
  const categories = [
    ...faces.map((id, index) => ({
      id, label: '一二三四五六'[index] + '点', description: `所有 ${index + 1} 点骰子的总和`
    })),
    { id: 'choice', label: '全选', description: '五颗骰子的点数总和' },
    { id: 'four', label: '四同', description: '至少四颗相同，计全部点数' },
    { id: 'house', label: '葫芦', description: '三同加一对或五同，计全部点数' },
    { id: 'smallStraight', label: '小顺', description: '至少四个连续点数，得 15 分' },
    { id: 'largeStraight', label: '大顺', description: '五个连续点数，得 30 分' },
    { id: 'yacht', label: '五同', description: '五颗全部相同，得 50 分' }
  ];

  function roll(n) {
    return Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
  }

  function rollCup(extra, six) {
    const dice = roll(extra ? 4 : 3);
    if (six) dice[Math.floor(Math.random() * dice.length)] = 6;
    return dice;
  }

  function sicbo(values, choice, stake) {
    if (values.length === 4) {
      // Prefer a winning trio, then retain a six when possible.
      let best, priority = -1;
      for (let excluded = 3; excluded >= 0; excluded--) {
        const trio = values.filter((_, i) => i !== excluded);
        const result = sicbo(trio, choice, stake);
        const score = (result.won ? 2 : 0) + (trio.includes(6) ? 1 : 0);
        if (score > priority) {
          best = { ...result, excluded };
          priority = score;
        }
      }
      return best;
    }
    const [a, b, c] = values;
    const sum = a + b + c;
    const outcome = a === b && b === c ? 'triple' : sum <= 10 ? 'small' : 'big';
    const won = choice === outcome ||
      (outcome !== 'triple' && choice === (sum % 2 ? 'odd' : 'even'));
    const net = won ? stake * (outcome === 'triple' ? 24 : 1) : -stake;
    return { sum, outcome, won, net, payout: stake + net };
  }

  function scores(dice) {
    const counts = Array(6).fill(0);
    for (const die of dice) counts[die - 1]++;

    const result = {};
    let sum = 0, run = 0, longest = 0;
    counts.forEach((count, i) => {
      result[faces[i]] = count * (i + 1);
      sum += result[faces[i]];
      run = count ? run + 1 : 0;
      longest = Math.max(longest, run);
    });
    const yacht = counts.includes(5);
    const house = yacht || (counts.includes(3) && counts.includes(2));
    result.choice = sum;
    result.four = yacht || counts.includes(4) ? sum : 0;
    result.house = house ? sum : 0;
    result.smallStraight = longest >= 4 ? 15 : 0;
    result.largeStraight = longest === 5 ? 30 : 0;
    result.yacht = yacht ? 50 : 0;
    return result;
  }

  function totals(sheet) {
    let total = 0, filled = 0;
    for (const { id } of categories) {
      const value = sheet[id];
      if (!Number.isFinite(value)) continue;
      total += value;
      filled++;
    }
    return { total, filled, over: filled >= rounds };
  }

  const yachtTarget = 48;
  const multipliers = [1, 2, 5, 10, 20];
  function yachtBet(multiplier, total) {
    const stake = multipliers.includes(multiplier) ? 100 * multiplier : 0;
    const payout = total >= yachtTarget ? 2 * stake : 0;
    return { stake, payout, net: payout - stake };
  }

  const engine = { rounds, yachtTarget, multipliers, yachtBet, roll, rollCup, sicbo, categories, scores, totals };
  if (typeof window !== 'undefined') window.DiceEngine = engine;
  if (typeof module !== 'undefined') module.exports = engine;
})();
