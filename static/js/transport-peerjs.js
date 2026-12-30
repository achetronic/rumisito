const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const RTC_CONFIG = { iceServers: ICE_SERVERS };

// Fixed namespace keeps Rumisito IDs apart from other games on the public broker.
const PEER_PREFIX = 'rumisito-3f6b1c84-9a2e-4f7d-b0c5-8d2f4a71e6b3';

const FALLBACK_CODES = new Set(['negotiation-failed', 'network', 'server-error', 'socket-error', 'socket-closed']);

export function sanitizeRoomId(raw) {
  return String(raw || 'mesa-1').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-') || 'mesa-1';
}

export class PeerJSTransport {
  constructor({ role, roomId, onMessage, onPeerOpen, onStatus, onError, onNegotiationFailed }) {
    this.role = role;
    this.roomId = sanitizeRoomId(roomId);
    this.onMessage = onMessage;
    this.onPeerOpen = onPeerOpen;
    this.onStatus = onStatus;
    this.onError = onError;
    this.onNegotiationFailed = onNegotiationFailed;
    this.peer = null;
    this.hostConn = null;
    this.peerConns = new Map();
  }

  destroy() {
    try { this.hostConn?.close(); } catch (_) {}
    for (const conn of this.peerConns.values()) { try { conn.close(); } catch (_) {} }
    this.peerConns.clear();
    try { this.peer?.destroy(); } catch (_) {}
    this.peer = null;
  }

  reportError(err) {
    this.onError?.(err?.message || String(err));
  }

  connect() {
    const PeerCtor = window.Peer;
    if (!PeerCtor) {
      this.onError?.('The signaling library did not load.');
      return;
    }
    const hostPeerId = `${PEER_PREFIX}-host-${this.roomId}`;
    const myId = this.role === 'host' ? hostPeerId : undefined;
    this.onStatus?.(this.role === 'host' ? 'Creating room' : 'Connecting', 'work');

    this.peer = new PeerCtor(myId, { debug: 0, config: RTC_CONFIG });

    this.peer.on('open', () => {
      if (this.role === 'host') {
        this.onStatus?.('Room ready', 'ok');
        return;
      }
      const conn = this.peer.connect(hostPeerId, { reliable: true });
      this.hostConn = conn;
      conn.on('open', () => {
        this.onStatus?.('Connected', 'ok');
        this.onPeerOpen?.('host');
      });
      conn.on('data', (data) => this.onMessage?.('host', data));
      conn.on('close', () => this.onError?.('The host closed the connection.'));
      conn.on('error', (err) => this.reportError(err));
    });

    this.peer.on('connection', (conn) => {
      this.peerConns.set(conn.peer, conn);
      conn.on('open', () => {
        this.onStatus?.('Player joined', 'ok');
        this.onPeerOpen?.(conn.peer);
      });
      conn.on('data', (data) => this.onMessage?.(conn.peer, data));
      conn.on('close', () => this.peerConns.delete(conn.peer));
      conn.on('error', (err) => this.reportError(err));
    });

    this.peer.on('error', (err) => {
      const code = err?.type || 'error';
      if (this.role === 'peer' && this.onNegotiationFailed && FALLBACK_CODES.has(code)) {
        this.onNegotiationFailed(code);
      } else if (code === 'unavailable-id') {
        this.onError?.(`Room ${this.roomId} already exists.`);
      } else if (code === 'peer-unavailable') {
        this.onError?.(`Room ${this.roomId} not found.`);
      } else if (code === 'negotiation-failed') {
        this.onError?.('The connection could not be negotiated.');
      } else {
        this.onError?.(`Signaling error: ${code}`);
      }
    });
  }

  sendToHost(payload) {
    if (this.hostConn?.open) this.hostConn.send(payload);
  }

  sendToPeer(peerId, payload) {
    const conn = this.peerConns.get(peerId);
    if (conn?.open) conn.send(payload);
  }
}
