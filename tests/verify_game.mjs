import assert from 'node:assert/strict';
import { RoomSession } from '../static/js/session.js';

let nextId = 50000;
const tile = (color, num) => ({ id: nextId++, color, num, joker: false });

function makeBus() {
  const guests = new Map();
  let counter = 0;
  const bus = {
    host: null,
    toHost(from, payload) {
      bus.host?.onMessage(from.peerKey, payload);
    },
    toPeer(peerId, payload) {
      guests.get(peerId)?.onMessage('host', payload);
    },
    factoryFor(isHost) {
      return (options) => {
        const peerKey = isHost ? 'host' : `token-${counter++}`;
        const transport = {
          kind: options.kind,
          role: options.role,
          peerKey,
          onMessage: options.onMessage,
          connect() {
            if (isHost) bus.host = this;
            else guests.set(peerKey, this);
            options.onPeerOpen?.(isHost ? 'relay' : 'host');
          },
          destroy() {
            if (isHost) bus.host = null;
            else guests.delete(peerKey);
          },
          sendToHost(payload) {
            bus.toHost(this, payload);
          },
          sendToPeer(peerId, payload) {
            bus.toPeer(peerId, payload);
          },
        };
        return transport;
      };
    },
  };
  return bus;
}

const bus = makeBus();
const hostSnaps = [];
const guestSnaps = [];
const hostToasts = [];
const guestToasts = [];

const host = new RoomSession({
  onState: (snap) => hostSnaps.push(snap),
  onToast: (key) => hostToasts.push(key),
  transportFactory: bus.factoryFor(true),
});
host.host('partida-test', { name: 'Ana', avatar: '' }, { timerSeconds: 60 });

const guest = new RoomSession({
  onState: (snap) => guestSnaps.push(snap),
  onToast: (key) => guestToasts.push(key),
  transportFactory: bus.factoryFor(false),
});
guest.join('partida-test', { name: 'Beto', avatar: '' });

assert.equal(host.engine.players.length, 2, 'both players are in the room');
assert.equal(host.startGame(), true, 'the host starts the game');
assert.equal(hostSnaps.at(-1).started, true);

const engine = host.engine;
const winnerIdx = engine.turn;
const loserIdx = (winnerIdx + 1) % engine.players.length;

// While the game runs, the other player cannot act out of turn.
if (loserIdx === 0) {
  host.sendIntent({ type: 'draw' });
  assert.equal(hostToasts.at(-1), 'reject.not-your-turn', 'the host rejects an out-of-turn intent');
} else {
  guest.sendIntent({ type: 'draw' });
  assert.equal(guestToasts.at(-1), 'reject.not-your-turn', 'the guest gets the rejection');
}

const runA = [tile(0, 4), tile(0, 5), tile(0, 6)];
const runB = [tile(1, 10), tile(1, 11), tile(1, 12)];
const loserRack = [tile(2, 1), tile(2, 2), tile(2, 3)];
for (const t of [...runA, ...runB, ...loserRack]) engine.tiles.set(t.id, t);
engine.players[winnerIdx].rack = [...runA, ...runB];
engine.players[winnerIdx].hasMeld = false;
engine.players[loserIdx].rack = [...loserRack];

const play = { type: 'play', sets: [runA.map((t) => ({ id: t.id })), runB.map((t) => ({ id: t.id }))] };
if (winnerIdx === 0) host.sendIntent(play);
else guest.sendIntent(play);

const game = engine.lastGame;
assert.ok(game, 'the game ends when a rack is emptied');
assert.equal(game.winner, winnerIdx, 'the player who emptied the rack wins');
assert.equal(game.scores[winnerIdx], 6, 'the winner scores the tiles left on the other rack');
assert.equal(game.scores[loserIdx], -6, 'the loser scores their rack as a negative');
assert.equal(hostSnaps.at(-1).ended, true, 'the host is told the game ended');
assert.equal(guestSnaps.at(-1).ended, true, 'the guest is told the game ended');
assert.equal(hostSnaps.at(-1).table.length, 2, 'the winning sets are on the table');
assert.equal(guestSnaps.at(-1).table.length, 2, 'the guest sees the same table');

// A new game deals again and clears the result.
const before = host.engine.stamp;
assert.equal(host.startGame(), true, 'the host can start another game');
assert.equal(hostSnaps.at(-1).started, true, 'the new game is running');
assert.equal(hostSnaps.at(-1).ended, false, 'the previous result is cleared');
assert.equal(hostSnaps.at(-1).rack.length, 14, 'the new game deals 14 tiles');
assert.equal(guestSnaps.at(-1).rack.length, 14, 'the guest is dealt 14 tiles too');
assert.ok(hostSnaps.at(-1).stamp > before, 'the state advanced');

host.destroy();
guest.destroy();

console.log('game checks passed');
