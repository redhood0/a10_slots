'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../dice-model.js'), 'utf8'), {window});

test('all hold patterns keep dice sorted, distinct and in their own slots on reroll', () => {
  const values = [6, 2, 4, 2, 1];
  for (let mask = 0; mask < 32; mask++) {
    const held = values.map((_, i) => !!(mask & (1 << i)));
    const places = window.yachtPlaces(values, held, false);
    const reroll = window.yachtPlaces(values.map((v,i) => held[i] ? v : 7-v), held, false);
    assert.equal(new Set(places.map(p => [p.x,p.z].join(','))).size, 5);
    places.forEach((p,i) => {
      assert.equal(p.rack, held[i]);
      if (held[i]) assert.deepEqual(p, reroll[i]);
      places.forEach((q,j) => {
        if (p.rack === q.rack && p.x < q.x) assert.ok(values[i] <= values[j]);
      });
    });
    assert.ok(window.yachtPlaces(values, held, true).every(p => p.rack));
  }
});
