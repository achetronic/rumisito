const ROOM_KDF_SALT = 'rumisito';
const ROOM_KDF_ITERATIONS = 120000;
const ROOM_CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toBase64Url(bytes) {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generateRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let code = '';
  for (const b of bytes) code += ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length];
  return code;
}

export async function deriveRoomKey(roomName) {
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(roomName), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode(ROOM_KDF_SALT),
      iterations: ROOM_KDF_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function roomTopicId(roomName) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(roomName.toLowerCase()));
  return toBase64Url(new Uint8Array(digest)).slice(0, 22);
}

export async function sealMessage(key, id, message) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = encoder.encode(JSON.stringify({ id, msg: message }));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  return JSON.stringify({ i: toBase64(iv), c: toBase64(new Uint8Array(cipher)) });
}

export async function openMessage(key, raw) {
  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch (_) {
    return null;
  }
  if (!envelope || typeof envelope.i !== 'string' || typeof envelope.c !== 'string') return null;
  try {
    const iv = fromBase64(envelope.i);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, fromBase64(envelope.c));
    const parsed = JSON.parse(decoder.decode(plain));
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch (_) {
    return null;
  }
}
