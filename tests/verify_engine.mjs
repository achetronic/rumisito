import assert from 'node:assert/strict';
import {
  RoomEngine,
  TURN_TIMER_DEFAULT,
  isGroup,
  isJoker,
  isRun,
  isValidSet,
  makeDeck,
  setPoints,
  setsPoints,
  tileValue,
} from '../static/js/engine.js';

let nextId = 9000;
function tile(color, num) {
  return { id: nextId++, color, num, joker: false };
}

function joker() {
  return { id: nextId++, color: -1, num: 0, joker: true };
}

function run(color, ...nums) {
  return nums.map((num) => tile(color, num));
}

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function engineWith(players, state = {}) {
  const engine = new RoomEngine();
  for (let i = 0; i < players; i++) engine.addPlayer(`p${i}`, `P${i}`);
  engine.started = true;
  engine.tiles = new Map();
  engine.pool = state.pool ?? [];
  engine.table = state.table ?? [];
  engine.players.forEach((player, i) => {
    player.rack = state.racks?.[i] ?? [];
    player.hasMeld = (state.meld ?? []).includes(i);
  });
  engine.turn = state.turn ?? 0;
  const all = [...engine.table.flat(), ...engine.players.flatMap((p) => p.rack), ...engine.pool];
  for (const t of all) engine.tiles.set(t.id, t);
  return engine;
}

function play(engine, playerIdx, tiles) {
  return engine.applyPlay(playerIdx, tiles);
}

// Deck
const deck = makeDeck(seeded(1));
assert.equal(deck.length, 106, 'deck has 106 tiles');
assert.equal(deck.filter(isJoker).length, 2, 'deck has 2 jokers');
assert.equal(deck.filter((t) => !isJoker(t) && t.color === 0 && t.num === 7).length, 2, 'two copies per colour and number');

// Sets
assert.ok(isGroup([...run(0, 5), ...run(1, 5), ...run(2, 5)]), 'group of three colours');
assert.ok(isGroup([...run(0, 5), ...run(1, 5), ...run(2, 5), ...run(3, 5)]), 'group of four colours');
assert.ok(!isGroup([...run(0, 5), ...run(0, 5), ...run(1, 5)]), 'group rejects a repeated colour');
assert.ok(!isGroup([...run(0, 5), ...run(1, 5), ...run(2, 6)]), 'group rejects mixed numbers');

assert.ok(isRun(run(1, 4, 5, 6)), 'plain run');
assert.ok(isRun([...run(1, 4), joker(), ...run(1, 6)]), 'run with a joker in the gap');
assert.ok(!isRun([...run(1, 12, 13), ...run(1, 1)]), '1 cannot follow 13');
assert.ok(!isRun([...run(1, 4, 4), ...run(1, 5)]), 'run rejects a duplicated number');
assert.ok(!isRun([...run(1, 4), ...run(2, 5), ...run(1, 6)]), 'run rejects mixed colours');
assert.ok(!isValidSet([joker(), joker()]), 'jokers alone are not a set');
assert.ok(isValidSet([joker(), joker(), tile(0, 3)]), 'two jokers and one tile form a set');

// Joker scoring
assert.equal(setPoints([...run(0, 5), joker(), ...run(0, 7)]), 18, 'joker scores the missing 6');
assert.equal(setPoints([...run(0, 11, 12), joker()]), 36, 'joker extends a run to its best value');
assert.equal(setPoints([...run(0, 9), ...run(1, 9), joker()]), 27, 'joker in a group scores the group number');
assert.equal(setsPoints([run(0, 4, 5, 6), run(1, 10, 11, 12)]), 48, 'initial meld sums every set');
assert.equal(tileValue(joker()), 30, 'a joker left on the rack scores 30');

// Initial meld
{
  const engine = engineWith(2, { racks: [run(0, 4, 5, 6)] });
  assert.deepEqual(play(engine, 0, [engine.players[0].rack.slice()]), { ok: false, error: 'meld-too-small' }, 'meld under 30 is rejected');
}
{
  const rack = [...run(0, 4, 5, 6), ...run(1, 10, 11, 12), tile(2, 1)];
  const engine = engineWith(2, { racks: [rack] });
  const result = play(engine, 0, [rack.slice(0, 3), rack.slice(3, 6)]);
  assert.equal(result.ok, true, 'meld of 48 points is accepted');
  assert.equal(engine.table.length, 2, 'both sets reach the table');
  assert.equal(engine.turn, 1, 'the turn passes');
}
{
  const table = run(0, 9, 10, 11);
  const engine = engineWith(2, { table: [table], racks: [run(0, 12), []], meld: [1] });
  const result = play(engine, 0, [[...table, engine.players[0].rack[0]]]);
  assert.deepEqual(result, { ok: false, error: 'meld-first' }, 'the table is off limits before the initial meld');
}

// A player without a meld can play next to an open table, as long as the table sets stay untouched.
{
  const table = run(0, 10, 11, 12);
  const elevenA = tile(0, 11);
  const elevenB = tile(1, 11);
  const elevenC = tile(2, 11);
  const engine = engineWith(2, {
    table: [table],
    racks: [
      [],
      [elevenA, elevenB, elevenC],
    ],
    meld: [0],
  });
  engine.turn = 1;
  const result = play(engine, 1, [[elevenA, elevenB, elevenC], table.slice()]);
  assert.equal(result.ok, true, 'a fresh meld of 33 points is accepted while the table is open');
  assert.equal(engine.table.length, 2, 'the new set joins the table');
  assert.equal(engine.snapshotFor(0).table[0][0].num, 11, 'the table keeps the order of sets submitted by the player');
  assert.equal(engine.snapshotFor(0).table[1][0].num, 10, 'the second set follows in the same order');
}
{
  const table = run(0, 10, 11, 12);
  const blackThirteen = tile(0, 13);
  const elevenA = tile(0, 11);
  const elevenB = tile(1, 11);
  const elevenC = tile(2, 11);
  const engine = engineWith(2, {
    table: [table],
    racks: [[], [elevenA, elevenB, elevenC, blackThirteen]],
    meld: [0],
  });
  engine.turn = 1;
  const result = play(engine, 1, [
    [elevenA, elevenB, elevenC],
    [...table, blackThirteen],
  ]);
  assert.deepEqual(result, { ok: false, error: 'meld-first' }, 'extending a table set before the first meld is rejected');
}
{
  const table = run(0, 6, 7, 8, 9);
  const blackTen = tile(0, 10);
  const blackEleven = tile(0, 11);
  const elevenA = tile(0, 11);
  const elevenB = tile(1, 11);
  const elevenC = tile(2, 11);
  const engine = engineWith(2, {
    table: [table],
    racks: [[], [blackTen, blackEleven, elevenA, elevenB, elevenC]],
    meld: [0],
  });
  engine.turn = 1;
  const result = play(engine, 1, [
    [table[0], table[1], table[2]],
    [table[3], blackTen, blackEleven],
    [elevenA, elevenB, elevenC],
  ]);
  assert.deepEqual(result, { ok: false, error: 'meld-first' }, 'splitting a table set before the first meld is rejected');
}

// Readies and single-player local rooms.
{
  const engine = new RoomEngine();
  engine.addPlayer('a', 'A');
  engine.addPlayer('b', 'B');
  assert.deepEqual(engine.readies, [false, false], 'nobody is ready on arrival');
  engine.setReady(0);
  assert.equal(engine.allReady(), false, 'one ready is not enough');
  engine.setReady(1);
  assert.equal(engine.allReady(), true, 'all ready starts the lobby');
  assert.equal(engine.startGame(), true, 'the game starts once everyone is ready');
  assert.deepEqual(engine.readies, [false, false], 'readies reset when the game starts');
}
{
  const engine = new RoomEngine();
  engine.addPlayer('a', 'A');
  assert.equal(engine.startGame(), true, 'a solo local game can start');
  assert.equal(engine.players[0].rack.length, 14, 'the solo player gets 14 tiles');
}

// The first meld only counts the new sets, never the tiles already on the table.
{
  const table = run(0, 10, 11, 12);
  const seven = tile(0, 7);
  const eight = tile(0, 8);
  const jokerTile = joker();
  const engine = engineWith(2, {
    table: [table],
    racks: [[], [seven, eight, jokerTile]],
    meld: [0],
  });
  engine.turn = 1;
  const result = play(engine, 1, [[seven, eight, jokerTile], table.slice()]);
  assert.deepEqual(result, { ok: false, error: 'meld-too-small' }, '24 points with a charged table is still a short meld');
}

// Manipulation
{
  const table = [run(0, 4), run(1, 4), run(2, 4), run(3, 4)];
  const blueFour = table[1][0];
  const engine = engineWith(2, { table, racks: [[...run(1, 3), ...run(1, 5, 6)]], meld: [0] });
  const rack = engine.players[0].rack;
  const result = play(engine, 0, [
    [rack[0], blueFour, rack[1], rack[2]],
    [table[0][0], table[2][0], table[3][0]],
  ]);
  assert.equal(result.ok, true, 'a group can be split to build a run');
}
{
  const table = run(0, 9, 10, 11);
  const engine = engineWith(2, { table: [table], racks: [run(1, 4, 5, 6)], meld: [0] });
  assert.deepEqual(play(engine, 0, [engine.players[0].rack.slice()]), { ok: false, error: 'table-tile-removed' }, 'table tiles stay on the table');
}
{
  const table = run(0, 9, 10, 11);
  const engine = engineWith(2, { table: [table], racks: [run(0, 12)], meld: [0] });
  const rack = engine.players[0].rack;
  const result = play(engine, 0, [[...table, rack[0]]]);
  assert.equal(result.ok, true, 'extending a run works');
  assert.equal(engine.players[0].rack.length, 0, 'the played tile leaves the rack');
}
{
  const table = [run(0, 9, 10, 11), run(0, 4, 5, 6)];
  const engine = engineWith(2, { table, racks: [run(2, 3, 4, 5)], meld: [0] });
  assert.deepEqual(play(engine, 0, table.map((set) => set.slice())), { ok: false, error: 'no-rack-tile' }, 'a play must use a rack tile');
}
{
  const table = run(0, 9, 10, 11);
  const engine = engineWith(2, { table: [table], racks: [run(0, 12)], meld: [0] });
  const rack = engine.players[0].rack;
  assert.deepEqual(play(engine, 0, [[...table, rack[0]], rack.slice()]), { ok: false, error: 'duplicate-tile' }, 'a tile cannot appear twice');
}
{
  const table = run(0, 9, 10, 11);
  const engine = engineWith(2, { table: [table], racks: [run(0, 13), run(0, 12)], meld: [0] });
  const result = play(engine, 0, [[...table, engine.players[1].rack[0]]]);
  assert.deepEqual(result, { ok: false, error: 'tile-not-available' }, 'a tile from another rack is rejected');
}

// Joker retrieval
{
  const jkr = joker();
  const table = [...run(0, 5), jkr, ...run(0, 7)];
  const engine = engineWith(2, { table: [table], racks: [[tile(0, 6), ...run(1, 5, 6, 7)]], meld: [0] });
  const rack = engine.players[0].rack;
  const result = play(engine, 0, [
    [table[0], rack[0], table[2]],
    [jkr, rack[1], rack[2], rack[3]],
  ]);
  assert.equal(result.ok, true, 'clearing a joker and replaying it in a new set works');
}

// Draw and pool
{
  const engine = engineWith(2, { pool: run(0, 1, 2, 3) });
  const result = engine.applyDraw(0);
  assert.equal(result.ok, true);
  assert.equal(engine.players[0].rack.length, 1, 'drawing adds a tile');
  assert.equal(engine.turn, 1, 'drawing ends the turn');
  assert.equal(engine.pool.length, 2, 'the drawn tile leaves the pool');
}
{
  const engine = engineWith(2, { pool: run(0, 1, 2, 3, 4) });
  const result = engine.applyIncomplete(0);
  assert.equal(result.ok, true);
  assert.equal(engine.players[0].rack.length, 3, 'an incomplete turn draws three tiles');
  assert.equal(engine.turn, 1, 'the turn passes');
}
{
  const engine = engineWith(2, { pool: [] });
  assert.equal(engine.applyDraw(0).ok, true);
  const second = engine.applyDraw(1);
  assert.ok(second.ended, 'everyone passing on an empty pool ends the game');
  assert.equal(engine.lastGame.scores.reduce((a, b) => a + b, 0), 0, 'scores are zero-sum');
}

// Timer
{
  const engine = new RoomEngine();
  assert.equal(engine.turnTimerSeconds, TURN_TIMER_DEFAULT, 'the timer defaults to 60 seconds');
  engine.setTurnTimer(0);
  assert.equal(engine.turnTimerSeconds, 0, 'the timer can be disabled per room');
  engine.setTurnTimer('nope');
  assert.equal(engine.turnTimerSeconds, TURN_TIMER_DEFAULT, 'bad values fall back to the default');
}

// Scoring
{
  const engine = engineWith(2, { racks: [[], [...run(0, 5, 6), joker()]] });
  const game = engine.endGame(0);
  assert.deepEqual(game.scores, [41, -41], 'the winner scores the other racks, joker included');
  assert.equal(engine.round.wins[0], 1);
  assert.equal(engine.round.scores[0], 41);
}
{
  const engine = engineWith(2);
  engine.round.wins = [1, 1];
  engine.round.scores = [10, 25];
  assert.equal(engine.roundWinner(), 1, 'ties in games won are broken by score');
}

console.log('engine checks passed');
