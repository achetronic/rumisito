import assert from 'node:assert/strict';
import {
  deriveRoomKey,
  generateRoomCode,
  openMessage,
  roomTopicId,
  sealMessage,
} from '../static/js/crypto.js';

const code = generateRoomCode();
assert.match(code, /^[a-z2-9]{16}$/, 'room codes use the safe alphabet');

const key = await deriveRoomKey('sala-uno');
const envelope = await sealMessage(key, 'msg-1', { type: 'intent', n: 3 });
const opened = await openMessage(key, envelope);
assert.deepEqual(opened, { id: 'msg-1', msg: { type: 'intent', n: 3 } }, 'a message round-trips with the room key');

const otherKey = await deriveRoomKey('sala-dos');
assert.equal(await openMessage(otherKey, envelope), null, 'a different room key cannot open the message');
assert.equal(await openMessage(key, 'not json'), null, 'garbage input is rejected');
assert.equal(await openMessage(key, JSON.stringify({ i: 'x', c: 'y' })), null, 'tampered envelopes are rejected');

const topicA = await roomTopicId('Sala-Uno');
const topicB = await roomTopicId('sala-uno');
assert.equal(topicA, topicB, 'topic ids ignore case');
assert.notEqual(topicA, await roomTopicId('sala-dos'), 'different rooms get different topics');
assert.ok(!topicA.includes('sala'), 'the topic does not reveal the room name');

console.log('crypto checks passed');
