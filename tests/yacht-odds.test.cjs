'use strict';

// Exact two-round odds: enumerate unordered hands and weight by ordered outcomes.
const {scores}=require('../dice-engine.js');
function outcomes(n) {
  const counts=new Map();
  function visit(dice) {
    if(dice.length===n) {
      const key=[...dice].sort().join('');
      counts.set(key,(counts.get(key)||0)+1);
    } else for(let d=1;d<=6;d++) visit(dice+d);
  }
  visit('');
  return [...counts].map(([key,count])=>[key,count/6**n]);
}
const rolls=Array.from({length:6},(_,i)=>outcomes(i));
const hands=rolls[5].map(([key])=>key);
const points=hands.map(key=>Object.entries(scores([...key].map(Number))));
const holds=rolls.flat().map(([key])=>key);
const transitions=holds.map(key=>rolls[5-key.length].map(([extra,p])=>
  [hands.indexOf([...(key+extra)].sort().join('')),p]));
const choices=hands.map(hand=>Array.from(new Set(Array.from({length:32},(_,mask)=>
  holds.indexOf([...hand].filter((_,i)=>mask&(1<<i)).join(''))))));

// Keeping all five is equivalent to scoring immediately.
function round(values) {
  for(let rollsLeft=2;rollsLeft>=0;rollsLeft--) {
    const expected=transitions.map(list=>list.reduce((sum,[i,p])=>sum+p*values[i],0));
    if(!rollsLeft) return expected[0];
    values=choices.map(ids=>Math.max(...ids.map(id=>expected[id])));
  }
}
function winChance(target) {
  const cache=new Map();
  function second(used,needed) {
    if(needed<=0) return 1;
    const key=used+needed;
    if(!cache.has(key)) cache.set(key,round(points.map(row=>
      Number(row.some(([id,n])=>id!==used && n>=needed)))));
    return cache.get(key);
  }
  return round(points.map(row=>Math.max(...row.map(([id,n])=>second(id,target-n)))));
}
const {yachtTarget}=require('../dice-engine.js');
const assert=require('node:assert/strict');
require('node:test')('yacht goal gives a small house edge against optimal play',()=>{
  assert.ok(winChance(yachtTarget-1)>0.5);
  const chance=winChance(yachtTarget);
  assert.ok(chance>0.48 && chance<0.5, String(chance));
});
