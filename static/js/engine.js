export const COLORS = 4;
export const NUM_MAX = 13;
export const HAND_SIZE = 14;
export const JOKERS = 2;
export const INITIAL_MELD_MIN = 30;
export const JOKER_VALUE = 30;
export const TURN_TIMER_DEFAULT = 60;
export const JOLT_PENALTY_DRAW = 3;
export const MAX_PLAYERS = 4;

export function makeDeck(rng = Math.random) {
  const tiles = [];
  let id = 0;
  for (let copy = 0; copy < 2; copy++)
    for (let color = 0; color < COLORS; color++)
      for (let num = 1; num <= NUM_MAX; num++) tiles.push({ id: id++, color, num, joker: false });
  for (let i = 0; i < JOKERS; i++) tiles.push({ id: id++, color: -1, num: 0, joker: true });
  return shuffle(tiles, rng);
}

function shuffle(items, rng) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function isJoker(tile) {
  return tile.joker === true;
}

export function tileValue(tile) {
  return isJoker(tile) ? JOKER_VALUE : tile.num;
}

export function isGroup(tiles) {
  if (tiles.length < 3 || tiles.length > 4) return false;
  const plain = tiles.filter((t) => !isJoker(t));
  if (plain.length === 0) return false;
  const nums = new Set(plain.map((t) => t.num));
  const colors = new Set(plain.map((t) => t.color));
  return nums.size === 1 && colors.size === plain.length;
}

export function isRun(tiles) {
  if (tiles.length < 3 || tiles.length > NUM_MAX) return false;
  const plain = tiles.filter((t) => !isJoker(t));
  if (plain.length === 0) return false;
  if (new Set(plain.map((t) => t.color)).size !== 1) return false;
  const nums = plain.map((t) => t.num);
  if (new Set(nums).size !== nums.length) return false;
  return Math.max(...nums) - Math.min(...nums) + 1 <= tiles.length;
}

export function setShape(tiles) {
  if (isGroup(tiles)) return 'group';
  if (isRun(tiles)) return 'run';
  return null;
}

export function isValidSet(tiles) {
  return setShape(tiles) !== null;
}

function groupPoints(tiles) {
  const plain = tiles.filter((t) => !isJoker(t));
  return tiles.length * plain[0].num;
}

function runPoints(tiles) {
  const plain = tiles.filter((t) => !isJoker(t));
  const len = tiles.length;
  const low = Math.min(...plain.map((t) => t.num));
  const start = Math.min(low, NUM_MAX - len + 1);
  return (len * (2 * start + len - 1)) / 2;
}

export function setPoints(tiles) {
  let best = null;
  if (isGroup(tiles)) best = groupPoints(tiles);
  if (isRun(tiles)) best = Math.max(best ?? 0, runPoints(tiles));
  return best;
}

export function setsPoints(sets) {
  let total = 0;
  for (const tiles of sets) {
    const points = setPoints(tiles);
    if (points === null) return null;
    total += points;
  }
  return total;
}

export class RoomEngine {
  constructor() {
    this.players = [];
    this.byToken = new Map();
    this.started = false;
    this.turnTimerSeconds = TURN_TIMER_DEFAULT;
    this.pool = [];
    this.table = [];
    this.turn = 0;
    this.passes = 0;
    this.tiles = new Map();
    this.lastGame = null;
    this.round = { scores: [], wins: [], history: [] };
    this.readies = [];
    this.stamp = 0;
    this.turnEndsAt = 0;
  }

  resetTurnClock() {
    this.turnEndsAt = this.turnTimerSeconds > 0 ? Date.now() + this.turnTimerSeconds * 1000 : 0;
  }

  touch() {
    this.stamp += 1;
  }

  ended() {
    return this.lastGame !== null && !this.started;
  }

  snapshotFor(idx) {
    const player = this.players[idx];
    const plain = (tile) => ({ id: tile.id, color: tile.color, num: tile.num, joker: tile.joker });
    return {
      you: idx,
      stamp: this.stamp,
      started: this.started,
      ended: this.ended(),
      readies: this.readies.slice(),
      turn: this.turn,
      turnTimerSeconds: this.turnTimerSeconds,
      turnEndsAt: this.turnEndsAt,
      poolCount: this.pool.length,
      table: this.table.map((set) => set.map(plain)),
      rack: (player?.rack ?? []).map(plain),
      players: this.players.map((p) => ({
        name: p.name,
        avatar: p.avatar,
        rackCount: p.rack.length,
        hasMeld: p.hasMeld,
      })),
      round: {
        scores: this.round.scores.slice(),
        wins: this.round.wins.slice(),
        history: this.round.history.map((entry) => ({ winner: entry.winner, scores: entry.scores.slice() })),
      },
      lastGame: this.lastGame,
    };
  }

  addPlayer(token, name, avatar = '') {
    if (this.byToken.has(token)) {
      const idx = this.byToken.get(token);
      if (name) this.players[idx].name = name;
      if (avatar) this.players[idx].avatar = avatar;
      return idx;
    }
    if (this.started || this.players.length >= MAX_PLAYERS) return -1;
    const idx = this.players.length;
    this.players.push({ token, name, avatar, rack: [], hasMeld: false });
    this.byToken.set(token, idx);
    this.round.scores.push(0);
    this.round.wins.push(0);
    this.readies.push(false);
    this.touch();
    return idx;
  }

  setReady(idx, ready = true) {
    if (this.started || idx < 0 || idx >= this.players.length) return false;
    this.readies[idx] = Boolean(ready);
    this.touch();
    return true;
  }

  allReady() {
    return this.players.length > 0 && this.readies.length === this.players.length && this.readies.every(Boolean);
  }

  setProfile(idx, { name, avatar } = {}) {
    const player = this.players[idx];
    if (!player) return false;
    if (name) player.name = name;
    if (avatar !== undefined) player.avatar = avatar;
    this.touch();
    return true;
  }

  setTurnTimer(seconds) {
    const value = Number(seconds);
    this.turnTimerSeconds = Number.isFinite(value) && value >= 0 ? Math.floor(value) : TURN_TIMER_DEFAULT;
    if (this.started) this.resetTurnClock();
    this.touch();
  }

  startGame(rng = Math.random) {
    if (this.players.length < 2) return false;
    const deck = makeDeck(rng);
    this.tiles = new Map(deck.map((tile) => [tile.id, tile]));
    this.table = [];
    this.pool = [];
    this.passes = 0;
    this.started = true;
    this.lastGame = null;
    this.readies = this.readies.map(() => false);

    for (const player of this.players) {
      player.rack = [];
      player.hasMeld = false;
    }

    let cursor = 0;
    for (const player of this.players) {
      player.rack = deck.slice(cursor, cursor + HAND_SIZE);
      cursor += HAND_SIZE;
    }
    this.turn = this.pickStartingPlayer(deck.slice(cursor, cursor + this.players.length), rng);
    cursor += this.players.length;
    this.pool = deck.slice(cursor);
    this.resetTurnClock();
    this.touch();
    return true;
  }

  pickStartingPlayer(probe, rng) {
    let best = -1;
    let bestValue = -1;
    probe.forEach((tile, i) => {
      if (isJoker(tile) || tile.num <= bestValue) return;
      bestValue = tile.num;
      best = i % this.players.length;
    });
    return best < 0 ? Math.floor(rng() * this.players.length) : best;
  }

  currentPlayer() {
    return this.players[this.turn];
  }

  applyPlay(playerIdx, sets) {
    const failure = this.checkPlay(playerIdx, sets);
    if (failure) return { ok: false, error: failure };

    const player = this.players[playerIdx];
    const tableIds = new Set(this.table.flat().map((t) => t.id));
    const playedIds = new Set(sets.flat().map((t) => t.id));

    player.rack = player.rack.filter((t) => !playedIds.has(t.id));
    this.table = sets.map((tiles) => tiles.map((t) => this.tiles.get(t.id)));
    player.hasMeld = true;
    this.passes = 0;
    this.touch();

    if (player.rack.length === 0) return { ok: true, ended: this.endGame(playerIdx) };
    this.advanceTurn();
    return { ok: true, ended: null };
  }

  checkPlay(playerIdx, sets) {
    if (!this.started) return 'not-started';
    if (playerIdx !== this.turn) return 'not-your-turn';
    if (!Array.isArray(sets) || sets.length === 0) return 'empty-move';

    const player = this.players[playerIdx];
    const tableIds = new Set(this.table.flat().map((t) => t.id));
    const rackIds = new Set(player.rack.map((t) => t.id));
    const seen = new Set();
    const resolvedSets = [];

    for (const tiles of sets) {
      if (!Array.isArray(tiles)) return 'bad-set';
      const resolved = tiles.map((tile) => this.tiles.get(tile?.id));
      resolvedSets.push(resolved);
      for (const tile of resolved) {
        if (!tile) return 'tile-not-available';
        if (seen.has(tile.id)) return 'duplicate-tile';
        if (!tableIds.has(tile.id) && !rackIds.has(tile.id)) return 'tile-not-available';
        seen.add(tile.id);
      }
    }
    if (resolvedSets.some((tiles) => !isValidSet(tiles))) return 'bad-set';

    const fresh = this.freshSets(resolvedSets, tableIds);
    if (!player.hasMeld && fresh === null) return 'meld-first';
    for (const id of tableIds) if (!seen.has(id)) return 'table-tile-removed';
    const fromRack = [...seen].filter((id) => !tableIds.has(id));
    if (fromRack.length === 0) return 'no-rack-tile';

    if (!player.hasMeld) {
      const points = setsPoints(fresh);
      if (points === null || points < INITIAL_MELD_MIN) return 'meld-too-small';
    }
    return null;
  }

  freshSets(resolvedSets, tableIds) {
    const signature = (tiles) => tiles.map((tile) => tile.id).sort((a, b) => a - b).join(',');
    const pending = resolvedSets.slice();
    for (const set of this.table) {
      const at = pending.findIndex((tiles) => signature(tiles) === signature(set));
      if (at === -1) return null;
      pending.splice(at, 1);
    }
    for (const tiles of pending) {
      if (tiles.some((tile) => tableIds.has(tile.id))) return null;
    }
    return pending;
  }

  applyDraw(playerIdx) {
    if (!this.started) return { ok: false, error: 'not-started' };
    if (playerIdx !== this.turn) return { ok: false, error: 'not-your-turn' };
    const tile = this.pool.shift() ?? null;
    if (tile) this.currentPlayer().rack.push(tile);
    return this.passTurn(playerIdx, tile);
  }

  applyIncomplete(playerIdx) {
    if (!this.started) return { ok: false, error: 'not-started' };
    if (playerIdx !== this.turn) return { ok: false, error: 'not-your-turn' };
    const drawn = this.pool.splice(0, JOLT_PENALTY_DRAW);
    this.currentPlayer().rack.push(...drawn);
    return this.passTurn(playerIdx, drawn);
  }

  passTurn(playerIdx, drawn) {
    this.touch();
    if (this.pool.length === 0) this.passes++;
    if (this.pool.length === 0 && this.passes >= this.players.length) {
      const winner = this.lowestRackPlayer();
      return { ok: true, ended: this.endGame(winner), drawn };
    }
    this.advanceTurn();
    return { ok: true, ended: null, drawn };
  }

  advanceTurn() {
    this.turn = (this.turn + 1) % this.players.length;
    this.resetTurnClock();
  }

  lowestRackPlayer() {
    let best = 0;
    let bestValue = Infinity;
    this.players.forEach((player, idx) => {
      const value = player.rack.reduce((acc, t) => acc + tileValue(t), 0);
      if (value < bestValue) {
        bestValue = value;
        best = idx;
      }
    });
    return best;
  }

  resetRound() {
    this.round.scores = this.players.map(() => 0);
    this.round.wins = this.players.map(() => 0);
    this.round.history = [];
    this.lastGame = null;
    this.started = false;
    this.readies = this.players.map(() => false);
    this.touch();
  }

  endGame(winnerIdx) {
    this.started = false;
    this.turnEndsAt = 0;
    const totals = this.players.map((player) => player.rack.reduce((acc, t) => acc + tileValue(t), 0));
    const sum = totals.reduce((acc, value) => acc + value, 0);
    const game = { winner: winnerIdx, scores: totals.map((value, idx) => (idx === winnerIdx ? sum : -value)) };
    this.players.forEach((_, idx) => {
      this.round.scores[idx] += game.scores[idx];
    });
    this.round.wins[winnerIdx] += 1;
    this.round.history.push({ winner: winnerIdx, scores: game.scores.slice() });
    this.lastGame = game;
    return game;
  }

  roundWinner() {
    let best = 0;
    for (let i = 1; i < this.players.length; i++) {
      const wins = this.round.wins[i];
      const bestWins = this.round.wins[best];
      if (wins > bestWins) best = i;
      else if (wins === bestWins && this.round.scores[i] > this.round.scores[best]) best = i;
    }
    return best;
  }
}
