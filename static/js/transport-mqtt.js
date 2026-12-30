import { deriveRoomKey, openMessage, roomTopicId, sealMessage } from './crypto.js';
import { playerToken } from './profile.js';

const MQTT_SRC = 'https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js';
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://mqtt-dashboard.com:8884/mqtt',
  'wss://broker-cn.emqx.io:8084/mqtt',
];
const CONNECT_TIMEOUT_MS = 9000;
const SEEN_LIMIT = 400;
const TOPIC_ROOT = 'rumisito/v1';

let mqttLibPromise = null;

function loadMqttLib() {
  if (window.mqtt) return Promise.resolve(window.mqtt);
  if (!mqttLibPromise) {
    mqttLibPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = MQTT_SRC;
      script.onload = () => (window.mqtt ? resolve(window.mqtt) : reject(new Error('mqtt')));
      script.onerror = () => reject(new Error('mqtt'));
      document.head.appendChild(script);
    });
  }
  return mqttLibPromise;
}

function topicToken(token) {
  return String(token || 'guest').replace(/[^A-Za-z0-9_-]/g, '_');
}

export class MqttTransport {
  constructor({ role, roomId, onMessage, onPeerOpen, onStatus, onError }) {
    this.role = role;
    this.roomId = roomId;
    this.onMessage = onMessage;
    this.onPeerOpen = onPeerOpen;
    this.onStatus = onStatus;
    this.onError = onError;
    this.key = null;
    this.baseTopic = '';
    this.clients = [];
    this.seen = new Set();
    this.ready = false;
    this.destroyed = false;
    this.connectTimer = null;
  }

  async connect() {
    let lib;
    try {
      lib = await loadMqttLib();
    } catch (_) {
      this.onError?.('The relay library did not load.');
      return;
    }
    if (this.destroyed) return;

    try {
      this.key = await deriveRoomKey(this.roomId);
      const topicId = await roomTopicId(this.roomId);
      this.baseTopic = `${TOPIC_ROOT}/${topicId}`;
    } catch (_) {
      this.onError?.('The relay could not be prepared.');
      return;
    }
    if (this.destroyed) return;

    const toHostTopic = `${this.baseTopic}/to-host`;
    const subscribeTopic = this.role === 'host'
      ? toHostTopic
      : `${this.baseTopic}/g/${topicToken(playerToken())}`;

    this.connectTimer = setTimeout(() => {
      if (!this.ready && !this.destroyed) this.onError?.('The relay did not answer.');
    }, CONNECT_TIMEOUT_MS);

    for (const url of BROKERS) {
      const client = lib.connect(url, {
        clientId: `rum-${crypto.randomUUID().slice(0, 8)}`,
        clean: true,
        keepalive: 30,
        reconnectPeriod: 2000,
        connectTimeout: 6000,
      });
      this.clients.push(client);

      client.on('connect', () => {
        if (this.destroyed) return;
        client.subscribe(subscribeTopic, { qos: 1 });
        if (!this.ready) {
          this.ready = true;
          clearTimeout(this.connectTimer);
          if (this.role === 'peer') this.onStatus?.('Relayed', 'ok');
        }
        this.onPeerOpen?.(this.role === 'host' ? 'relay' : 'host');
      });

      client.on('message', (_topic, payload) => {
        this.handleRaw(payload);
      });

      client.on('error', () => {});
    }
  }

  async handleRaw(payload) {
    if (this.destroyed || !this.key) return;
    const parsed = await openMessage(this.key, payload.toString());
    if (!parsed || typeof parsed.id !== 'string' || !parsed.msg) return;
    if (this.seen.has(parsed.id)) return;
    this.seen.add(parsed.id);
    if (this.seen.size > SEEN_LIMIT) {
      this.seen.delete(this.seen.values().next().value);
    }
    const peerId = this.role === 'host' ? (parsed.msg.token || 'relay') : 'host';
    this.onMessage?.(peerId, parsed.msg);
  }

  async publish(topic, payload) {
    if (!this.key || this.destroyed) return;
    const envelope = await sealMessage(this.key, crypto.randomUUID(), payload);
    for (const client of this.clients) {
      if (client.connected) client.publish(topic, envelope, { qos: 1 });
    }
  }

  sendToHost(payload) {
    if (!this.baseTopic) return;
    return this.publish(`${this.baseTopic}/to-host`, payload);
  }

  sendToPeer(peerId, payload) {
    if (!this.baseTopic) return;
    return this.publish(`${this.baseTopic}/g/${topicToken(peerId)}`, payload);
  }

  destroy() {
    this.destroyed = true;
    clearTimeout(this.connectTimer);
    for (const client of this.clients) {
      try { client.end(true); } catch (_) {}
    }
    this.clients = [];
  }
}
