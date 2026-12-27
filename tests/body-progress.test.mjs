import test from 'node:test';
import assert from 'node:assert/strict';
import bp from '../js/body-progress.js';

const { upsertWaistEntry, removeWaistEntry, summarizeWaist, sortProgressPhotos } = bp;

test('upsertWaistEntry validates range, replaces duplicate date, and sorts ascending', () => {
  let list = [];
  list = upsertWaistEntry(list, { date: '2026-12-27', cm: 82.44 });
  list = upsertWaistEntry(list, { date: '2026-12-20', cm: 84.0 });
  list = upsertWaistEntry(list, { date: '2026-12-27', cm: 82.1 });
  assert.deepEqual(list, [
    { date: '2026-12-20', cm: 84 },
    { date: '2026-12-27', cm: 82.1 }
  ]);
  assert.throws(() => upsertWaistEntry(list, { date: '2026-12-27', cm: 25 }));
  assert.throws(() => upsertWaistEntry(list, { date: 'bad-date', cm: 80 }));
});

test('removeWaistEntry and summarizeWaist handle empty and multi-entry states', () => {
  assert.deepEqual(summarizeWaist([]), { count: 0, latest: null, first: null, deltaCm: null, minCm: null, maxCm: null });
  const list = [
    { date: '2026-12-10', cm: 86 },
    { date: '2026-12-27', cm: 83.2 }
  ];
  const sum = summarizeWaist(list);
  assert.equal(sum.count, 2);
  assert.equal(sum.deltaCm, -2.8);
  assert.equal(sum.minCm, 83.2);
  assert.equal(sum.maxCm, 86);
  assert.deepEqual(removeWaistEntry(list, '2026-12-10'), [{ date: '2026-12-27', cm: 83.2 }]);
});

test('sortProgressPhotos orders oldest to newest by date then createdAt', () => {
  const photos = [
    { id: 'c', date: '2026-12-27', createdAt: 30 },
    { id: 'a', date: '2026-12-01', createdAt: 20 },
    { id: 'b', date: '2026-12-01', createdAt: 10 }
  ];
  assert.deepEqual(sortProgressPhotos(photos).map(p => p.id), ['b', 'a', 'c']);
});

test('filterPhotosForOwner isolates photos by ownerKey and scopes legacy photos only to owner', () => {
  const { filterPhotosForOwner } = bp;
  const photos = [
    { id: 'legacy', date: '2026-12-20', createdAt: 1 },
    { id: 'owner-1', ownerKey: 'owner', date: '2026-12-26', createdAt: 2 },
    { id: 'user-a', ownerKey: 'uid-a', date: '2026-12-27', createdAt: 3 },
    { id: 'user-b', ownerKey: 'uid-b', date: '2026-12-27', createdAt: 4 }
  ];

  assert.deepEqual(filterPhotosForOwner(photos, 'owner').map(p => p.id), ['legacy', 'owner-1']);
  assert.deepEqual(filterPhotosForOwner(photos, 'uid-a').map(p => p.id), ['user-a']);
  assert.deepEqual(filterPhotosForOwner(photos, 'uid-b').map(p => p.id), ['user-b']);
  assert.deepEqual(filterPhotosForOwner(photos, '').map(p => p.id), []);
});
