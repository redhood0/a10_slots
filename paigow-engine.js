'use strict';

(() => {
  // Each adjacent pair of IDs forms a named pair, strongest first.
  const groups = [
    ['至尊',12,24], ['天',66], ['地',11], ['人',44], ['和',13],
    ['梅',55], ['长三',33], ['板凳',22], ['斧头',56], ['红头',46],
    ['高脚',16], ['铜锤',15], ['杂九',36,45], ['杂八',26,35],
    ['杂七',25,34], ['杂五',14,23]
  ];
  const tiles = groups.flatMap(([name,a,b=a],group) => [a,b].map(face => {
    const pips = [Math.floor(face/10),face%10];
    return {name, group, pips, total:pips[0]+pips[1], high:group ? 16-group : 0};
  }));
  function deal() {
    const deck = tiles.map((_,i)=>i);
    for(let i=0;i<8;i++){
      const j=i+Math.floor(Math.random()*(deck.length-i));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck.slice(0,8);
  }
  function hand(a,b) {
    const ids=[a,b];
    const [x,y]=ids.map(i=>tiles[i]).sort((l,r)=>r.high-l.high);
    if(x.group===y.group) {
      return {tiles:ids,rank:300-x.group,label:x.group===0?'至尊宝':'双'+x.name};
    }
    if((x.group===1||x.group===2)&&(y.total===9||y.total===8)) {
      return {tiles:ids,rank:(y.total===9?220:200)+x.high,label:x.name+(y.total===9?'王':'杠')};
    }
    const score=y.group===0 ? Math.max((x.total+3)%10,(x.total+6)%10) : (x.total+y.total)%10;
    return {tiles:ids,rank:score ? score*16+x.high : 0,label:score+' 点'};
  }
  function splits([a,b,c,d]) {
    return [[hand(a,b),hand(c,d)],[hand(a,c),hand(b,d)],[hand(a,d),hand(b,c)]]
      .map(pair=>pair.sort((l,r)=>l.rank-r.rank));
  }
  // Compare both hands with the distribution of possible two-tile hands.
  // The dealer and the hint use only their own four tiles.
  const strength=new Map();
  const ranks=tiles.flatMap((_,i)=>tiles.slice(0,i).map((_,j)=>hand(i,j).rank));
  for(const rank of new Set(ranks)) strength.set(rank,ranks.filter(n=>n<rank).length);
  function recommend(options) {
    const scores=options.map(([low,high])=>strength.get(low.rank)+strength.get(high.rank));
    return scores.indexOf(Math.max(...scores));
  }
  function settle(player,bank) {
    return player.reduce((net,h,i)=>net+Number(h.rank>bank[i].rank),-1);
  }
  const engine={tiles,deal,hand,splits,recommend,settle};
  if(typeof window!=='undefined') window.PaiGow=engine;
  if(typeof module!=='undefined') module.exports=engine;
})();
