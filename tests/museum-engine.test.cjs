'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {cards,start,phase,preview,turn,restore,halls,relics} = require('../museum-engine.js');

function deal(hand,owned=[]) {
  const state = start(owned);
  const rest = cards.map(c=>c.id).filter(id=>!hand.includes(id));
  state.hand = [...hand,...rest.splice(0,8-hand.length)];
  state.deck = rest;
  return state;
}

test('museum deck contains four full suits and short plays only collect scoring cards', () => {
  const s = deal([12,25,28]);
  assert.equal(new Set([...s.hand,...s.deck]).size,52);
  assert.deepEqual(cards.slice(8,13).map(c=>c.value),[10,10,10,10,11]);
  const before = structuredClone(s);
  const p = preview(s,[12,25,28]);
  assert.deepEqual(s,before);
  assert.equal(p.total,(16+11+12+11)*2);
  assert.deepEqual(p.collected,[0,1]);
  assert.deepEqual(turn(s,[12,25,28]),p);
  assert.equal(s.score,p.total);
  assert.equal(s.hand.length,8);
  assert.ok(!s.hand.includes(28));
  assert.equal(s.plays,3);
  assert.equal(s.swaps,3);
});

test('four categories boost the completing hand and all further plays in that hall', () => {
  const s = deal([26,39,40]);
  s.collected = [0,1];
  turn(s,[26,39]);
  assert.equal(s.score,(16+4)*5);
  assert.equal(preview(s,[40]).total,(8+3)*4);
  assert.equal(preview(s,[40]).collected.length,4);
  assert.deepEqual(start([0]).collected,[]);
});

test('swaps replace only selected cards and reject illegal actions without state changes', () => {
  const s = deal([0,1,2,3,4,5,6,7]);
  for (const ids of [[],[0,0],[52],[8],[1,2,3,4,5,6]]) assert.equal(turn(s,ids),null);
  for (let i=0;i<3;i++) {
    turn(s,s.hand.slice(-5),true);
    assert.deepEqual(s.hand.slice(0,3),[0,1,2]);
    assert.deepEqual(s.collected,[]);
  }
  const before = structuredClone(s);
  assert.equal(turn(s,[0],true),null);
  assert.deepEqual(s,before);
  assert.equal(s.plays,4);
  assert.equal(s.deck.length,29);
  assert.equal(s.score,0);
});

test('a winning final play creates three unique offers, saved without rerolling', () => {
  const s = deal([13,14,15,16,17],[0,2]);
  s.plays = 1;
  s.score = halls[2].target-1;
  turn(s,s.hand.slice(0,5));
  assert.equal(phase(s),'choose');
  assert.equal(s.offers.length,3);
  assert.equal(new Set([...s.offers,...s.owned]).size,5);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(s))),s);
  assert.equal(turn(s,[s.hand[0]]),null);
  assert.equal(restore({...s,offers:[]}),null);
  assert.equal(restore({...s,hand:s.hand.map(()=>0)}),null);
  assert.equal(restore({...s,deck:[99]}),null);
  assert.equal(restore({...s,owned:['0',2]}),null);
  assert.equal(restore(null),null);
});

test('relic effects stack with the closing exhibit, and exhausted plays end a run', () => {
  const s = deal([0,13],[0,1,5,9]);
  assert.equal(s.plays,5);
  s.plays = 1;
  const result = turn(s,[0,13]);
  assert.equal(result.points,16+4+12+20);
  assert.equal(result.mult,2+3+8);
  assert.equal(phase(s),'loss');
  assert.equal(turn(s,[s.hand[0]],true),null);
  const win = deal([0],[0,1,2,3]);
  win.score = halls[4].target-1;
  turn(win,[0]);
  assert.equal(phase(win),'win');
  assert.deepEqual(win.offers,[]);
  assert.equal(restore(win),win);
});

test('all relic score steps add up to the same total shown in the preview', () => {
  for (let id=0;id<relics.length;id++) {
    const s = deal([10,23,36,49],[id]);
    const {hand,steps,total} = preview(s,[10,23,36,49]);
    assert.equal((hand.base+steps.reduce((n,r)=>n+r.points,0)) *
      (hand.mult+steps.reduce((n,r)=>n+r.mult,0)),total);
  }
});
