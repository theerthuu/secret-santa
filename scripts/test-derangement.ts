import assert from 'node:assert/strict';
import { randomDerangement } from '../lib/derangement';

const sizes = [3, 4, 5, 6, 7, 10, 20];
const RUNS = 5000;

for (const n of sizes) {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  const seenRecipientsForFirst = new Set<string>();

  for (let r = 0; r < RUNS; r++) {
    const map = randomDerangement(ids);
    const givers = Object.keys(map);
    const recipients = Object.values(map);

    assert.equal(givers.length, n, 'every participant gives exactly one gift');
    assert.equal(new Set(recipients).size, n, 'every participant receives exactly one gift');
    assert.deepEqual([...recipients].sort(), [...ids].sort(), 'recipients are exactly the participants');
    
for (const g of givers) {
  assert.notEqual(g, map[g], 'Nobody draws themselves');

  assert.notEqual(
    g,
    map[map[g]],
    'Mutual gifting detected'
  );
}
    // Any draw order works because the mapping is fixed up front: the last drawer always has a valid recipient.
    const order = [...ids].sort(() => Math.random() - 0.5);
    const taken = new Set<string>();
    for (const giver of order) {
      const rec = map[giver];
      assert.ok(!taken.has(rec), 'no recipient assigned twice');
      assert.notEqual(rec, giver);
      taken.add(rec);
    }
    seenRecipientsForFirst.add(map[ids[0]]);
  }
  // Sanity: randomness actually varies (for n>2, p0 should receive several different people)
  if (n > 2) assert.ok(seenRecipientsForFirst.size >= Math.min(n - 1, 2), 'assignments vary between runs');
  console.log(`n=${String(n).padStart(2)}  OK  (${RUNS} random assignments, all valid)`);
}

assert.throws(() => randomDerangement(['only-one']), /three participants/);
assert.throws(() => randomDerangement([]), /three participants/);
assert.throws(() => randomDerangement(['a', 'b']), /three participants/);

console.log('Fewer than 3 participants correctly rejected');
console.log('All derangement tests passed.');
