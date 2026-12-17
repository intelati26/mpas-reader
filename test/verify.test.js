import test from 'node:test';
import assert from 'node:assert/strict';

// Fake <img>: frames listed in `exists` load, everything else errors. Records load order.
const requested = [];
let exists = new Set();
globalThis.Image = class {
  set src(u) {
    if (!u) return;
    const h = Number(u.match(/_f(\d+)\.png/)[1]);
    requested.push(h);
    queueMicrotask(() => (exists.has(h) ? this.onload?.() : this.onerror?.()));
  }
};
globalThis.window = {};
const { verifyRun } = await import('../src/mpas.js');

const mk = run => ({ model: 'm', domain: 'full', run, plots: [] });
const plot = hours => ({ name: 'p', hours });

test('first frame found: all hours reported at once, gaps removed in the background', async () => {
  requested.length = 0;
  exists = new Set([0, 1, 2, 4]); // f003 missing
  let all = null; const missing = [];
  const n = await verifyRun(mk('2026121601'), plot([0, 1, 2, 3, 4]), {
    onAll: hs => { all = hs; }, onFound: () => {}, onMissing: h => missing.push(h), getFocus: () => 0,
  });
  assert.deepEqual(all, [0, 1, 2, 3, 4]);
  assert.deepEqual(missing, [3]);
  assert.equal(n, 5);
});

test('background checks start nearest to where the user is looking', async () => {
  requested.length = 0;
  exists = new Set([0, 1, 2, 3, 4, 5, 6]);
  await verifyRun(mk('2026121602'), plot([0, 1, 2, 3, 4, 5, 6]), {
    onAll: () => {}, onFound: () => {}, onMissing: () => {}, getFocus: () => 5,
  });
  assert.equal(requested[0], 0); // first frame
  assert.equal(requested[1], 5); // then the user's frame, not f001
});

test('first frame missing: falls back to checking each hour', async () => {
  requested.length = 0;
  exists = new Set([2, 3]);
  const found = []; let all = null;
  await verifyRun(mk('2026121603'), plot([0, 1, 2, 3]), {
    onAll: hs => { all = hs; }, onFound: h => found.push(h), onMissing: () => {}, getFocus: () => 0,
  });
  assert.equal(all, null);
  assert.deepEqual(found, [2, 3]);
});
