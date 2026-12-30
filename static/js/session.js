import { RoomEngine } from './engine.js';
import { PeerJSTransport, sanitizeRoomId } from './transport-peerjs.js';
import { MqttTransport } from './transport-mqtt.js';
import { playerToken } from './profile.js';

const PEER_FALLBACK_TIMEOUT_MS = 9000;

const REJECTIONS = {
  'meld-too-small': 'The first meld must add up to at least 30 points.',
  'meld-first': 'You cannot touch the table before your first meld.',
  'bad-set': 'A set on the table is not valid.',
  'table-tile-removed': 'Tiles on the table must stay on the table.',
  'no-rack-tile': 'Play at least one tile from your rack.',
  'duplicate-tile': 'A tile appears twice.',
  'tile-not-available': 'That tile is not available.',
  'empty-move': 'Play something or draw a tile.',
  'not-your-turn': 'It is not your turn.',
  'not-started': 'The game has not started.',
};

export function rejectionText(code) {
  return REJECTIONS[code] ?? code;
}

export class RoomSession {
  constructor({ onState, onConn, onToast, transportFactory } = {}) {
    this.onState = onState;
    this.onConn = onConn;
    this.onToast = onToast;
    this.transportFactory = transportFactory ?? null;
    this.engine = new RoomEngine();
    this.role = 'host';
    this.roomId = '';
    this.profile = { name: '', avatar: '' };
    this.transport = null;
    this.relay = null;
    this.peerRoute = new Map();
    this.peerToPlayerIdx = new Map();
    this.fallbackTimer = null;
    this.turnTimeout = null;
    this.usingRelay = false;
    this.offline = false;
    this.inRoom = false;
  }

  setConn(text, kind = 'idle') {
    this.onConn?.(text, kind);
  }

  resetTransport() {
    clearTimeout(this.fallbackTimer);
    this.fallbackTimer = null;
    clearTimeout(this.turnTimeout);
    this.turnTimeout = null;
    try { this.transport?.destroy?.(); } catch (_) {}
    try { this.relay?.destroy?.(); } catch (_) {}
    this.transport = null;
    this.relay = null;
    this.peerRoute.clear();
    this.peerToPlayerIdx.clear();
    this.usingRelay = false;
  }

  buildTransport(kind, options) {
    if (this.transportFactory) return this.transportFactory({ kind, ...options });
    if (kind === 'mqtt') return new MqttTransport(options);
    return new PeerJSTransport(options);
  }

  get hostIndex() {
    return 0;
  }

  host(roomId, profile, { timerSeconds = 60 } = {}) {
    this.resetTransport();
    this.offline = false;
    this.role = 'host';
    this.roomId = sanitizeRoomId(roomId);
    this.profile = profile;
    this.engine = new RoomEngine();
    this.engine.setTurnTimer(timerSeconds);
    this.engine.addPlayer(playerToken(), profile.name, profile.avatar);
    this.inRoom = true;

    const forceRelay = typeof location !== 'undefined'
      && new URLSearchParams(location.search).get('relay') === '1';

    if (!forceRelay) {
      this.transport = this.createPeerTransport('host', () => {});
      this.transport.connect();
    }
    this.relay = this.createRelay();
    this.relay.connect();
    this.setConn(this.roomId, 'ok');
    this.broadcast();
  }

  join(roomId, profile) {
    this.resetTransport();
    this.offline = false;
    this.role = 'peer';
    this.roomId = sanitizeRoomId(roomId);
    this.profile = profile;
    this.inRoom = false;
    this.engine = new RoomEngine();

    const forceRelay = typeof location !== 'undefined'
      && new URLSearchParams(location.search).get('relay') === '1';
    if (forceRelay) {
      this.fallbackToRelay();
      return;
    }

    this.setConn('Connecting', 'work');
    const transport = this.createPeerTransport('peer', () => {
      if (this.transport === transport) this.fallbackToRelay();
    });
    this.transport = transport;
    transport.connect();
    this.fallbackTimer = setTimeout(() => {
      if (this.transport === transport && !this.inRoom) this.fallbackToRelay();
    }, PEER_FALLBACK_TIMEOUT_MS);
  }

  playOffline(names) {
    this.resetTransport();
    this.offline = true;
    this.role = 'host';
    this.roomId = 'local';
    this.inRoom = true;
    this.engine = new RoomEngine();
    this.engine.setTurnTimer(0);
    names.forEach((name, index) => this.engine.addPlayer(`local-${index}`, name || `Player ${index + 1}`));
    this.engine.startGame();
    this.setConn('Local game', 'ok');
    this.emitLocal();
  }

  createRelay() {
    let relay;
    const active = () => this.relay === relay || this.transport === relay;
    relay = this.buildTransport('mqtt', {
      role: this.role,
      roomId: this.roomId,
      onMessage: (peerId, msg) => { if (active()) this.handleMessage(peerId, msg, relay); },
      onPeerOpen: () => { if (active()) this.handlePeerOpen(relay); },
      onStatus: (text, kind) => {
        if (this.role === 'peer' && this.transport === relay) this.setConn(text, kind || 'ok');
      },
      onError: (message) => {
        if (this.role !== 'peer' || this.transport !== relay) return;
        this.setConn(message, 'err');
        this.onToast?.(message);
      },
    });
    return relay;
  }

  createPeerTransport(role, onFallback) {
    let transport;
    transport = this.buildTransport('peerjs', {
      role,
      roomId: this.roomId,
      onMessage: (peerId, msg) => { if (this.transport === transport) this.handleMessage(peerId, msg, transport); },
      onPeerOpen: () => { if (this.transport === transport) this.handlePeerOpen(transport); },
      onStatus: (text, kind) => { if (this.transport === transport) this.setConn(text, kind || 'ok'); },
      onError: (message) => {
        if (this.transport !== transport) return;
        this.setConn(message, 'err');
        this.onToast?.(message);
      },
      onNegotiationFailed: onFallback,
    });
    return transport;
  }

  fallbackToRelay() {
    if (this.role !== 'peer' || this.usingRelay) return;
    this.usingRelay = true;
    clearTimeout(this.fallbackTimer);
    this.fallbackTimer = null;
    try { this.transport?.destroy?.(); } catch (_) {}
    this.setConn('Connecting through relay', 'work');
    const relay = this.createRelay();
    this.transport = relay;
    relay.connect();
  }

  handlePeerOpen(route) {
    if (this.role === 'peer') {
      this.transport?.sendToHost({
        type: 'hello',
        token: playerToken(),
        name: this.profile.name,
        avatar: this.profile.avatar,
      });
      return;
    }
    if (route) this.broadcast();
  }

  startGame() {
    if (this.role !== 'host' || this.offline) return false;
    if (this.engine.players.length < 2 || this.engine.started) return false;
    this.engine.startGame();
    this.broadcast();
    return true;
  }

  scheduleTurnTimer() {
    clearTimeout(this.turnTimeout);
    this.turnTimeout = null;
    if (this.role !== 'host' || this.offline) return;
    if (!this.engine.started || this.engine.turnTimerSeconds <= 0) return;
    const delay = Math.max(0, this.engine.turnEndsAt - Date.now()) + 60;
    this.turnTimeout = setTimeout(() => this.expireTurn(), delay);
  }

  expireTurn() {
    clearTimeout(this.turnTimeout);
    this.turnTimeout = null;
    if (this.role !== 'host' || this.offline) return;
    if (!this.engine.started || this.engine.turnTimerSeconds <= 0) return;
    this.applyIntent(this.engine.turn, { type: 'draw' });
  }

  sendIntent(intent) {
    if (this.offline) {
      this.applyIntent(this.engine.turn, intent);
      return;
    }
    if (this.role === 'host') {
      this.applyIntent(this.hostIndex, intent);
      return;
    }
    this.transport?.sendToHost({ type: 'intent', token: playerToken(), intent });
  }

  applyIntent(idx, intent, peerId = null) {
    const result = this.runIntent(idx, intent);
    if (!result.ok) {
      const text = rejectionText(result.error);
      if (peerId && this.peerRoute.has(peerId)) {
        this.peerRoute.get(peerId)?.sendToPeer(peerId, { type: 'reject', error: text });
      } else {
        this.onToast?.(text);
      }
      return false;
    }
    this.broadcast();
    return true;
  }

  runIntent(idx, intent) {
    if (!intent || typeof intent !== 'object') return { ok: false, error: 'empty-move' };
    if (intent.type === 'play') return this.engine.applyPlay(idx, intent.sets);
    if (intent.type === 'draw') return this.engine.applyDraw(idx);
    if (intent.type === 'incomplete') return this.engine.applyIncomplete(idx);
    return { ok: false, error: 'empty-move' };
  }

  emitLocal() {
    if (this.offline) {
      this.onState?.(this.engine.snapshotFor(this.engine.turn));
      return;
    }
    this.onState?.(this.engine.snapshotFor(this.hostIndex));
  }

  broadcast() {
    if (this.offline) {
      this.emitLocal();
      return;
    }
    const hostSnap = this.engine.snapshotFor(this.hostIndex);
    this.onState?.(hostSnap);
    for (const [peerId, idx] of this.peerToPlayerIdx.entries()) {
      const snap = this.engine.snapshotFor(idx);
      const route = this.peerRoute.get(peerId) ?? this.transport;
      route?.sendToPeer(peerId, { type: 'state', snap });
    }
    this.scheduleTurnTimer();
  }

  handleMessage(peerId, msg, route = null) {
    if (!msg || typeof msg !== 'object') return;
    if (this.role === 'host') {
      if (msg.type === 'hello') {
        const idx = this.engine.addPlayer(msg.token || peerId, msg.name, msg.avatar);
        if (idx >= 0) {
          this.peerToPlayerIdx.set(peerId, idx);
          if (route) this.peerRoute.set(peerId, route);
        }
        this.broadcast();
      } else if (msg.type === 'intent') {
        const idx = this.peerToPlayerIdx.get(peerId) ?? this.engine.byToken.get(msg.token);
        if (idx !== undefined) this.applyIntent(idx, msg.intent, peerId);
      }
      return;
    }
    if (msg.type === 'state') {
      if (!this.inRoom) {
        clearTimeout(this.fallbackTimer);
        this.fallbackTimer = null;
        this.setConn(this.usingRelay ? 'Relayed' : 'Connected', 'ok');
      }
      this.inRoom = true;
      this.onState?.(msg.snap);
    } else if (msg.type === 'reject') {
      this.onToast?.(msg.error);
    }
  }

  destroy() {
    this.resetTransport();
  }
}
