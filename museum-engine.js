'use strict';

(() => {
  const hands = typeof window === 'undefined' ? require('./museum-hands.js') : window.MuseumHands;
  const suits = ['文物','古董','字画','化石'];
  const items = ['青铜鼎','云纹玉璧','青铜面具','兽纹爵','青花瓷瓶','朱漆茶壶','珐琅座钟','牡丹香炉',
    '青山图','梅花扇','日出松图','墨竹卷','菊石','恐龙头骨','古鱼化石','三叶虫'];
  const halls = [
    {name:'青铜之光', target:300, suit:0},
    {name:'珍玩雅集', target:750, suit:1},
    {name:'丹青长卷', target:1300, suit:2},
    {name:'远古回响', target:2000, suit:3},
    {name:'万象大展', target:3200, suit:null}
  ];
  const cards = Array.from({length:52}, (_,id) => {
    const rank = id % 13 + 2, suit = Math.floor(id / 13);
    const icon = suit * 4 + (rank - 2) % 4;
    return {id, rank, suit, icon, label:rank <= 10 ? String(rank) : 'JQKA'[rank-11],
      value:rank === 14 ? 11 : Math.min(rank,10)};
  });

  // Each acquired piece is carried through the remaining halls.
  const relics = [
    {icon:0, text:'每手底分 +20', bonus:() => [20,0]},
    {icon:1, text:'对子或两对，倍率 +3', bonus:h => [0,['对子','两对'].includes(h.name) ? 3 : 0]},
    {icon:2, text:'每张计分的 J、Q、K 或 A，倍率 +1', bonus:h => [0,h.scoring.filter(c => c.rank >= 11).length]},
    {icon:4, text:'每张计分牌底分 +6', bonus:h => [6*h.scoring.length,0]},
    {icon:5, text:'至少两类藏品计分，倍率 +2', bonus:h => [0,new Set(h.scoring.map(c => c.suit)).size >= 2 ? 2 : 0]},
    {icon:6, text:'每厅多出牌 1 次', plays:1},
    {icon:9, text:'五张都计分，倍率 +4', bonus:h => [0,h.scoring.length === 5 ? 4 : 0]},
    {icon:10, text:'每手倍率 +1，再加 10 底分', bonus:() => [10,1]},
    {icon:12, text:'每张计分的 2 至 6，底分 +18', bonus:h => [18*h.scoring.filter(c => c.rank <= 6).length,0]},
    {icon:13, text:'最后一次出牌，倍率 +8', bonus:(h,s) => [0,s.plays === 1 ? 8 : 0]},
    {icon:14, text:'每剩 1 次换牌，底分 +12', bonus:(h,s) => [12*s.swaps,0]},
    {icon:15, text:'集齐四类后，额外倍率 +3', bonus:(h,s,full) => [0,full ? 3 : 0]}
  ];

  function shuffle(ids) {
    for (let i = ids.length-1; i > 0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [ids[i],ids[j]] = [ids[j],ids[i]];
    }
    return ids;
  }
  function start(owned = []) {
    const deck = shuffle(cards.map(c => c.id));
    return {owned, hand:deck.splice(0,8), deck, score:0, collected:[], swaps:3,
      plays:4 + owned.reduce((sum,id) => sum + (relics[id].plays || 0),0), offers:[]};
  }
  function phase(state) {
    if (state.score >= halls[state.owned.length].target) {
      return state.owned.length === halls.length - 1 ? 'win' : 'choose';
    }
    return state.plays ? 'playing' : 'loss';
  }
  function preview(state, ids) {
    if (phase(state) !== 'playing' || !ids.length || ids.length > 5 ||
        new Set(ids).size !== ids.length || !ids.every(id => state.hand.includes(id))) return null;
    const hand = hands.evaluate(ids.map(id => cards[id]));
    const hall = halls[state.owned.length];
    const collected = [...new Set([...state.collected,...hand.scoring.map(c => c.suit)])];
    const full = collected.length === suits.length;
    const steps = hand.scoring.map(c => ({
      card:c.id, points:c.value + (hall.suit === null ? 6 : c.suit === hall.suit ? 12 : 0), mult:0
    }));
    if (full) steps.push({catalog:true, points:0, mult:3});
    for (const id of state.owned) {
      const [points,mult] = relics[id].bonus?.(hand,state,full) || [0,0];
      if (points || mult) steps.push({relic:id, points, mult});
    }
    const points = steps.reduce((n,s) => n+s.points,hand.base);
    const mult = steps.reduce((n,s) => n+s.mult,hand.mult);
    return {hand, steps, collected, points, mult, total:points*mult};
  }
  function turn(state, ids, swap = false) {
    const result = preview(state,ids);
    if (!result || (swap && !state.swaps)) return null;
    if (swap) state.swaps--;
    else {
      state.plays--;
      state.score += result.total;
      state.collected = result.collected;
    }
    if (phase(state) === 'choose') {
      state.offers = shuffle(relics.map((_,i) => i).filter(id => !state.owned.includes(id))).slice(0,3);
    }
    state.hand = state.hand.filter(id => !ids.includes(id)).concat(state.deck.splice(0,ids.length));
    return result;
  }
  function restore(data) {
    const unique = (ids,size) => Array.isArray(ids) && new Set(ids).size === ids.length &&
      ids.every(id => Number.isInteger(id) && id >= 0 && id < size);
    if (!data || !Array.isArray(data.owned) || data.owned.length >= halls.length ||
        !Array.isArray(data.offers) || !unique([...data.owned,...data.offers],relics.length) ||
        !Array.isArray(data.hand) || data.hand.length !== 8 || !Array.isArray(data.deck) ||
        !unique([...data.hand,...data.deck],52) || !unique(data.collected,4) ||
        !Number.isSafeInteger(data.score) || data.score < 0 ||
        !Number.isInteger(data.plays) || data.plays < 0 || data.plays > 5 ||
        !Number.isInteger(data.swaps) || data.swaps < 0 || data.swaps > 3 ||
        data.deck.length < (data.swaps+data.plays)*5 ||
        data.offers.length !== (phase(data) === 'choose' ? 3 : 0)) return null;
    return data;
  }
  const engine = {suits, items, cards, halls, relics, start, phase, preview, turn, restore};
  if (typeof window !== 'undefined') window.Museum = engine;
  if (typeof module !== 'undefined') module.exports = engine;
})();
