import assert from 'node:assert/strict';
import { NUM_MAX, isJoker, isValidSet, makeDeck } from '../static/js/engine.js';
import { arrange, canArrange } from '../static/js/arrange.js';

let nextId = 10000;
const tile = (color, num) => ({ id: nextId++, color, num, joker: false });
const joker = () => ({ id: nextId++, color: -1, num: 0, joker: true });

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function bruteCanArrange(tiles) {
  const memo = new Map();
  const key = (list) => list.map((t) => (isJoker(t) ? 'J' : `${t.color}:${t.num}`)).sort().join(',');
  const rec = (list) => {
    if (list.length === 0) return true;
    if (list.length < 3) return false;
    const k = key(list);
    if (memo.has(k)) return memo.get(k);
    const [head, ...rest] = list;
    let found = false;
    for (let mask = 0; mask < 1 << rest.length && !found; mask++) {
      const group = [head];
      const remaining = [];
      for (let i = 0; i < rest.length; i++) {
        if (mask & (1 << i)) group.push(rest[i]);
        else remaining.push(rest[i]);
      }
      if (group.length < 3 || group.length > NUM_MAX) continue;
      if (!isValidSet(group)) continue;
      found = rec(remaining);
    }
    memo.set(k, found);
    return found;
  };
  return rec(tiles);
}

function checkArrangement(tiles, sets) {
  const seen = new Set();
  for (const set of sets) {
    assert.ok(isValidSet(set), `set is valid: ${set.map((t) => (isJoker(t) ? 'J' : `${t.color}:${t.num}`))}`);
    for (const t of set) {
      assert.ok(!seen.has(t.id), 'each tile appears once');
      seen.add(t.id);
    }
  }
  assert.equal(seen.size, tiles.length, 'the arrangement uses every tile');
}

function fromGrid(counts, jokers) {
  const tiles = [];
  counts.forEach((count, i) => {
    const color = Math.floor(i / 3);
    const num = (i % 3) + 1;
    for (let c = 0; c < count; c++) tiles.push(tile(color, num));
  });
  for (let j = 0; j < jokers; j++) tiles.push(joker());
  return tiles;
}

// Exhaustive: two colours, numbers 1-3, one copy each, 0-2 jokers.
{
  let cases = 0;
  for (let mask = 0; mask < 1 << 6; mask++) {
    for (let jokers = 0; jokers <= 2; jokers++) {
      const counts = [...Array(6)].map((_, i) => (mask & (1 << i)) ? 1 : 0);
      const tiles = fromGrid(counts, jokers);
      const expected = bruteCanArrange(tiles);
      const actual = canArrange(tiles);
      assert.equal(actual, expected, `grid ${counts.join('')} jokers ${jokers}`);
      if (actual) checkArrangement(tiles, arrange(tiles));
      cases++;
    }
  }
  console.log(`exhaustive two-colour domain: ${cases} cases`);
}

// Exhaustive: two copies per cell, two colours, numbers 1-2, 0-2 jokers.
{
  let cases = 0;
  for (let code = 0; code < 3 ** 4; code++) {
    const counts = [];
    let rest = code;
    for (let i = 0; i < 4; i++) {
      counts.push(rest % 3);
      rest = Math.floor(rest / 3);
    }
    for (let jokers = 0; jokers <= 2; jokers++) {
      const tiles = fromGrid(counts, jokers);
      assert.equal(canArrange(tiles), bruteCanArrange(tiles), `grid ${counts.join('')} jokers ${jokers}`);
      cases++;
    }
  }
  console.log(`exhaustive duplicate domain: ${cases} cases`);
}

// Exhaustive: one colour, numbers 1-5, 0-3 jokers (runs only).
{
  let cases = 0;
  for (let mask = 0; mask < 1 << 5; mask++) {
    for (let jokers = 0; jokers <= 3; jokers++) {
      const tiles = [];
      for (let num = 1; num <= 5; num++) if (mask & (1 << (num - 1))) tiles.push(tile(0, num));
      for (let j = 0; j < jokers; j++) tiles.push(joker());
      assert.equal(canArrange(tiles), bruteCanArrange(tiles), `mask ${mask} jokers ${jokers}`);
      cases++;
    }
  }
  console.log(`exhaustive run domain: ${cases} cases`);
}

// Exhaustive: four colours, a single number, 0-2 jokers (groups only).
{
  let cases = 0;
  for (let code = 0; code < 3 ** 4; code++) {
    let rest = code;
    const tiles = [];
    for (let color = 0; color < 4; color++) {
      const count = rest % 3;
      rest = Math.floor(rest / 3);
      for (let c = 0; c < count; c++) tiles.push(tile(color, 7));
    }
    for (let jokers = 0; jokers <= 2; jokers++) {
      const all = [...tiles, ...Array.from({ length: jokers }, () => joker())];
      assert.equal(canArrange(all), bruteCanArrange(all), `code ${code} jokers ${jokers}`);
      cases++;
    }
  }
  console.log(`exhaustive group domain: ${cases} cases`);
}

// Exhaustive: three colours, numbers 1-3, up to two copies per cell, tables up to nine tiles.
{
  let cases = 0;
  for (let code = 0; code < 3 ** 9; code++) {
    let rest = code;
    const counts = [];
    let total = 0;
    for (let i = 0; i < 9; i++) {
      const count = rest % 3;
      rest = Math.floor(rest / 3);
      counts.push(count);
      total += count;
    }
    if (total > 9) continue;
    const plain = counts.flatMap((count, i) =>
      Array.from({ length: count }, () => tile(Math.floor(i / 3), (i % 3) + 1)),
    );
    for (let jokers = 0; jokers <= 2; jokers++) {
      const tiles = [...plain, ...Array.from({ length: jokers }, () => joker())];
      const expected = bruteCanArrange(tiles);
      const actual = canArrange(tiles);
      assert.equal(actual, expected, `grid ${counts.join('')} jokers ${jokers}`);
      if (actual) checkArrangement(tiles, arrange(tiles));
      cases++;
    }
  }
  console.log(`exhaustive nine-cell domain: ${cases} cases`);
}

// Dense tables stay under a time budget.
{
  const deck = makeDeck(seeded(11));
  const started = performance.now();
  for (let round = 0; round < 20; round++) arrange(deck.slice(0, 60 + round * 2));
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 4000, `dense tables took ${elapsed.toFixed(1)} ms`);
  console.log(`20 dense tables in ${elapsed.toFixed(1)} ms`);
}

// Random cross-check against brute force.
{
  const rng = seeded(42);
  let mismatches = 0;
  for (let round = 0; round < 400; round++) {
    const tiles = [];
    const used = new Map();
    const size = 4 + Math.floor(rng() * 8);
    while (tiles.length < size) {
      if (rng() < 0.15) {
        tiles.push(joker());
        continue;
      }
      const color = Math.floor(rng() * 4);
      const num = 1 + Math.floor(rng() * 8);
      const k = `${color}:${num}`;
      if ((used.get(k) ?? 0) >= 2) continue;
      used.set(k, (used.get(k) ?? 0) + 1);
      tiles.push(tile(color, num));
    }
    if (canArrange(tiles) !== bruteCanArrange(tiles)) mismatches++;
    if (canArrange(tiles)) checkArrangement(tiles, arrange(tiles));
  }
  assert.equal(mismatches, 0, 'solver agrees with brute force on random tables');
}

// Property: every table built from valid sets is arrangeable.
{
  const rng = seeded(7);
  for (let round = 0; round < 300; round++) {
    const tiles = [];
    const used = new Map();
    const setsToBuild = 1 + Math.floor(rng() * 4);
    for (let s = 0; s < setsToBuild; s++) {
      let built = false;
      for (let attempt = 0; attempt < 30 && !built; attempt++) {
        const candidate = randomSet(rng, used);
        if (!candidate) continue;
        for (const t of candidate) {
          if (isJoker(t)) continue;
          const k = `${t.color}:${t.num}`;
          used.set(k, (used.get(k) ?? 0) + 1);
        }
        tiles.push(...candidate);
        built = true;
      }
    }
    if (tiles.length === 0) continue;
    assert.ok(canArrange(tiles), `constructed table of ${tiles.length} tiles is arrangeable`);
    checkArrangement(tiles, arrange(tiles));
  }
}

function randomSet(rng, used) {
  const available = (color, num) => (used.get(`${color}:${num}`) ?? 0) < 2;
  const jokersUsed = [...used.values()].reduce((a, b) => a + b, 0);
  void jokersUsed;
  if (rng() < 0.5) {
    const num = 1 + Math.floor(rng() * NUM_MAX);
    const color = Math.floor(rng() * 4);
    if (!available(color, num)) return null;
    const colors = [color, (color + 1) % 4, (color + 2) % 4].filter((c) => available(c, num));
    if (colors.length < 3) return null;
    return colors.map((c) => tile(c, num));
  }
  const color = Math.floor(rng() * 4);
  const len = 3 + Math.floor(rng() * 4);
  const lo = 1 + Math.floor(rng() * (NUM_MAX - len + 1));
  const nums = [];
  for (let n = lo; n < lo + len; n++) {
    if (!available(color, n)) return null;
    nums.push(n);
  }
  return nums.map((n) => tile(color, n));
}

// Full deck.
{
  const deck = makeDeck(seeded(3));
  const started = performance.now();
  const sets = arrange(deck);
  const elapsed = performance.now() - started;
  assert.ok(sets, 'the full 106-tile deck can be arranged');
  checkArrangement(deck, sets);
  console.log(`full deck arranged in ${elapsed.toFixed(1)} ms in ${sets.length} sets`);
}

// Shrinking: reduce an unarrangeable table to a minimal witness.
{
  const rng = seeded(99);
  let counterexample = null;
  for (let round = 0; round < 200 && !counterexample; round++) {
    const tiles = [];
    const used = new Map();
    for (let i = 0; i < 12; i++) {
      const color = Math.floor(rng() * 3);
      const num = 1 + Math.floor(rng() * 5);
      const k = `${color}:${num}`;
      if ((used.get(k) ?? 0) >= 2) continue;
      used.set(k, (used.get(k) ?? 0) + 1);
      tiles.push(tile(color, num));
    }
    if (tiles.length >= 4 && !canArrange(tiles)) counterexample = tiles;
  }
  assert.ok(counterexample, 'a counterexample exists to shrink');
  let minimal = counterexample;
  for (let i = minimal.length - 1; i >= 0; i--) {
    const without = minimal.filter((_, idx) => idx !== i);
    if (!canArrange(without) && without.length >= 3) minimal = without;
  }
  assert.equal(minimal.length, 3, 'a three-tile table is the smallest unarrangeable case');
  assert.ok(!canArrange(minimal));
  console.log(`shrunk counterexample to ${minimal.map((t) => `${t.color}:${t.num}`).join(' ')}`);
}

// Realistic tables built from valid sets stay fast.
{
  const rng = seeded(77);
  const started = performance.now();
  let tables = 0;
  for (let round = 0; round < 100; round++) {
    const used = new Map();
    const tiles = [];
    const target = 12 + Math.floor(rng() * 40);
    while (tiles.length < target) {
      const candidate = randomSet(rng, used);
      if (!candidate) continue;
      for (const t of candidate) used.set(`${t.color}:${t.num}`, (used.get(`${t.color}:${t.num}`) ?? 0) + 1);
      tiles.push(...candidate);
    }
    assert.ok(canArrange(tiles), `table of ${tiles.length} tiles`);
    tables++;
  }
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 2000, `${tables} realistic tables took ${elapsed.toFixed(1)} ms`);
  console.log(`${tables} realistic tables in ${elapsed.toFixed(1)} ms`);
}

console.log('arrange checks passed');
