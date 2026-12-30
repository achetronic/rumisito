import { COLORS, NUM_MAX, isJoker } from './engine.js';

const CELLS = COLORS * NUM_MAX;
const cell = (color, num) => color * NUM_MAX + (num - 1);

function keyOf(grid, jokers) {
  let key = '';
  for (let i = 0; i < CELLS; i++) key += String.fromCharCode(48 + grid[i]);
  return key + '|' + jokers;
}

const popcount = (n) => n.toString(2).replace(/0/g, '').length;

function combinations(items, size) {
  if (size === 0) return [[]];
  const out = [];
  for (let i = 0; i <= items.length - size; i++) {
    for (const rest of combinations(items.slice(i + 1), size - 1)) out.push([items[i], ...rest]);
  }
  return out;
}

class Solver {
  constructor(grid, jokers) {
    this.grid = grid;
    this.jokers = jokers;
    this.failed = new Set();
  }

  solve() {
    const key = keyOf(this.grid, this.jokers);
    if (this.failed.has(key)) return null;
    const specs = this.anchorSpecs();
    if (!specs) {
      if (this.jokers === 0) return [];
      this.failed.add(key);
      return null;
    }
    for (const spec of specs) {
      this.apply(spec);
      const rest = this.viable() ? this.solve() : null;
      this.undo(spec);
      if (rest) return [spec, ...rest];
    }
    this.failed.add(key);
    return null;
  }

  anchorSpecs() {
    let best = null;
    let bestColorOptions = Infinity;
    for (let num = 1; num <= NUM_MAX && !best; num++) {
      for (let color = 0; color < COLORS; color++) {
        if (this.grid[cell(color, num)] === 0) continue;
        let sameNumber = 0;
        for (let other = 0; other < COLORS; other++) {
          if (other !== color && this.grid[cell(other, num)] > 0) sameNumber++;
        }
        if (sameNumber < bestColorOptions) {
          bestColorOptions = sameNumber;
          best = { color, num };
        }
      }
    }
    return best ? [...this.candidates(best.color, best.num)] : null;
  }

  hasCandidate(color, num) {
    let others = 0;
    for (let other = 0; other < COLORS; other++) {
      if (other !== color && this.grid[cell(other, num)] > 0) others++;
    }
    if (1 + others + this.jokers >= 3) return true;
    for (let lo = Math.max(1, num - NUM_MAX + 1); lo <= num; lo++) {
      const hiMax = Math.min(NUM_MAX, lo + NUM_MAX - 1);
      for (let hi = Math.max(num, lo + 2); hi <= hiMax; hi++) {
        let holes = 0;
        for (let m = lo; m <= hi; m++) if (this.grid[cell(color, m)] === 0) holes++;
        if (holes <= this.jokers) return true;
      }
    }
    return false;
  }

  viable() {
    for (let color = 0; color < COLORS; color++) {
      for (let num = 1; num <= NUM_MAX; num++) {
        if (this.grid[cell(color, num)] === 0) continue;
        if (!this.hasCandidate(color, num)) return false;
      }
    }
    return true;
  }

  *candidates(color, num) {
    const others = [];
    for (let other = 0; other < COLORS; other++) {
      if (other !== color && this.grid[cell(other, num)] > 0) others.push(other);
    }
    const masks = [];
    for (let mask = 0; mask < 1 << others.length; mask++) masks.push(mask);
    masks.sort((a, b) => popcount(b) - popcount(a));
    for (const mask of masks) {
      const colors = [color];
      for (let i = 0; i < others.length; i++) if (mask & (1 << i)) colors.push(others[i]);
      const plain = colors.length;
      const minJokers = Math.max(0, 3 - plain);
      const maxJokers = Math.min(this.jokers, 4 - plain);
      for (let jokers = minJokers; jokers <= maxJokers; jokers++) {
        yield { kind: 'group', colors, num, jokers };
      }
    }

    const runs = [];
    for (let len = 3; len <= NUM_MAX; len++) {
      const loMin = Math.max(1, num - len + 1);
      const loMax = Math.min(num, NUM_MAX - len + 1);
      for (let lo = loMin; lo <= loMax; lo++) {
        const hi = lo + len - 1;
        const holes = [];
        const optional = [];
        for (let m = lo; m <= hi; m++) {
          if (this.grid[cell(color, m)] === 0) holes.push(m);
          else if (m !== num) optional.push(m);
        }
        const budget = this.jokers - holes.length;
        if (budget < 0) continue;
        for (let extra = 0; extra <= Math.min(budget, optional.length); extra++) {
          for (const picked of combinations(optional, extra)) {
            runs.push({ kind: 'run', color, lo, len, jokers: [...holes, ...picked] });
          }
        }
      }
    }
    runs.sort((a, b) => a.jokers.length - b.jokers.length || b.len - a.len);
    yield* runs;
  }

  apply(spec) {
    if (spec.kind === 'group') {
      for (const color of spec.colors) this.grid[cell(color, spec.num)] -= 1;
      this.jokers -= spec.jokers;
      return;
    }
    for (let m = spec.lo; m < spec.lo + spec.len; m++) {
      if (spec.jokers.includes(m)) continue;
      this.grid[cell(spec.color, m)] -= 1;
    }
    this.jokers -= spec.jokers.length;
  }

  undo(spec) {
    if (spec.kind === 'group') {
      for (const color of spec.colors) this.grid[cell(color, spec.num)] += 1;
      this.jokers += spec.jokers;
      return;
    }
    for (let m = spec.lo; m < spec.lo + spec.len; m++) {
      if (spec.jokers.includes(m)) continue;
      this.grid[cell(spec.color, m)] += 1;
    }
    this.jokers += spec.jokers.length;
  }
}

export function canArrange(tiles) {
  return arrange(tiles) !== null;
}

export function arrange(tiles) {
  const grid = new Uint8Array(CELLS);
  const pools = new Map();
  const jokers = [];
  for (const tile of tiles) {
    if (isJoker(tile)) {
      jokers.push(tile);
      continue;
    }
    const at = cell(tile.color, tile.num);
    grid[at] += 1;
    if (!pools.has(at)) pools.set(at, []);
    pools.get(at).push(tile);
  }
  if (tiles.length === 0) return [];
  if (jokers.length > 0 && grid.every((count) => count === 0)) return null;

  const specs = new Solver(grid, jokers.length).solve();
  if (!specs) return null;
  return materialize(specs, pools, jokers);
}

function materialize(specs, pools, jokers) {
  const take = (color, num) => pools.get(cell(color, num)).pop();
  const sets = [];
  for (const spec of specs) {
    if (spec.kind === 'group') {
      const tiles = spec.colors.map((color) => take(color, spec.num));
      for (let i = 0; i < spec.jokers; i++) tiles.push(jokers.pop());
      sets.push(tiles);
      continue;
    }
    const tiles = [];
    for (let m = spec.lo; m < spec.lo + spec.len; m++) {
      tiles.push(spec.jokers.includes(m) ? jokers.pop() : take(spec.color, m));
    }
    sets.push(tiles);
  }
  return sets;
}
