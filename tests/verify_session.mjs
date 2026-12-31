import assert from 'node:assert/strict';
import { RoomSession } from '../static/js/session.js';
import { playerToken } from '../static/js/profile.js';

function makeBus() {
  const guests = new Map();
  let counter = 0;
  const bus = {
    guests,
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

function wait() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// Host + guest handshake over fake transports.
{
  const bus = makeBus();
  let hostSession;
  let hostSnaps = [];
  let hostToasts = [];
  const hostOptions = {
    onState: (snap) => hostSnaps.push(snap),
    onToast: (text) => hostToasts.push(text),
    transportFactory: bus.factoryFor(true),
  };
  hostSession = new RoomSession(hostOptions);
  hostSession.host('sala-test', { name: 'Ana', avatar: '' }, { timerSeconds: 60 });

  let guestSession;
  let guestSnaps = [];
  let guestToasts = [];
  guestSession = new RoomSession({
    onState: (snap) => guestSnaps.push(snap),
    onToast: (text) => guestToasts.push(text),
    transportFactory: bus.factoryFor(false),
  });
  guestSession.join('sala-test', { name: 'Beto', avatar: '' });
  await wait();

  assert.equal(hostSession.engine.players.length, 2, 'hello adds the guest to the host engine');
  const lobbySnap = hostSnaps.at(-1);
  assert.equal(lobbySnap.started, false, 'the game has not started yet');
  assert.equal(lobbySnap.players[0].name, 'Ana');
  assert.equal(guestSnaps.at(-1).players.length, 2, 'the guest sees the lobby');
  assert.equal(guestSnaps.at(-1).you, 1, 'the guest knows their seat');

  assert.equal(hostSession.startGame(), true);
  const hostSnap = hostSnaps.at(-1);
  const guestSnap = guestSnaps.at(-1);
  assert.equal(hostSnap.started, true, 'the host starts the game');
  assert.equal(hostSnap.rack.length, 14, 'the host sees only their own rack');
  assert.equal(guestSnap.rack.length, 14, 'the guest gets their own rack');
  assert.equal(hostSnap.table.length, 0, 'the table starts empty');
  const hostIds = new Set(hostSnap.rack.map((t) => t.id));
  assert.ok(guestSnap.rack.every((t) => !hostIds.has(t.id)), 'the guest never receives the host rack');

  // The guest cannot play out of turn.
  const turn = hostSession.engine.turn;
  guestSession.sendIntent({ type: 'draw' });
  if (turn === 0) {
    assert.equal(guestToasts.at(-1), 'reject.not-your-turn', 'out-of-turn intents are rejected');
  } else {
    assert.equal(guestSnaps.at(-1).stamp > guestSnap.stamp, true, 'a valid draw advances the state');
  }

  // Host plays a deterministic invalid meld with two tiles.
  const hostTurn = hostSession.engine.turn;
  if (hostTurn === 0) {
    const rack = hostSession.engine.players[0].rack;
    hostSession.sendIntent({ type: 'play', sets: [rack.slice(0, 2).map((t) => ({ id: t.id }))] });
    assert.match(hostToasts.at(-1) ?? '', /^reject\./, 'an invalid meld is rejected locally');
  }

  assert.ok(hostSession.engine.turnEndsAt > Date.now(), 'the host arms a turn deadline');
  assert.ok(hostSession.turnTimeout, 'the host schedules the turn timeout');

  // Expiry draws for the player on turn and moves on.
  const stampBefore = hostSession.engine.stamp;
  const turnBefore = hostSession.engine.turn;
  hostSession.expireTurn();
  assert.ok(hostSession.engine.stamp > stampBefore, 'expiry advances the state');
  assert.notEqual(hostSession.engine.turn, turnBefore, 'expiry passes the turn');

  hostSession.destroy();
  guestSession.destroy();
}

// A room with the timer off never expires a turn.
{
  const snaps = [];
  const bus = makeBus();
  const session = new RoomSession({ onState: (snap) => snaps.push(snap), transportFactory: bus.factoryFor(true) });
  session.host('sala-sin-reloj', { name: 'Ana', avatar: '' }, { timerSeconds: 0 });
  assert.equal(session.engine.turnEndsAt, 0, 'no deadline when the timer is off');
  const before = snaps.length;
  session.expireTurn();
  assert.equal(snaps.length, before, 'expiry is inert with the timer off');
  session.destroy();
}

// Local room waits for every player to be ready, then deals.
{
  const snaps = [];
  const session = new RoomSession({ onState: (snap) => snaps.push(snap) });
  session.playLocal(['Ana', 'Beto']);
  assert.equal(snaps.at(-1).started, false, 'the local room waits before dealing');
  assert.deepEqual(snaps.at(-1).readies, [false, false], 'nobody is ready yet');
  session.sendReady();
  assert.deepEqual(snaps.at(-1).readies, [true, false], 'the first ready press marks the first player');
  assert.equal(snaps.at(-1).started, false, 'the game waits for the rest');
  session.sendReady();
  assert.equal(snaps.at(-1).started, true, 'all ready starts the local game');
  assert.equal(snaps.at(-1).rack.length, 14, 'the local game deals 14 tiles');
  assert.equal(snaps.at(-1).you, session.engine.turn, 'the snapshot belongs to the player on turn');
  const before = snaps.at(-1).stamp;
  const youBefore = snaps.at(-1).you;
  session.sendIntent({ type: 'draw' });
  assert.equal(snaps.at(-1).stamp > before, true, 'drawing advances the state');
  assert.notEqual(snaps.at(-1).you, youBefore, 'the next snapshot belongs to the other player');
}

console.log('session checks passed');
