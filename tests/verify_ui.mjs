import assert from 'node:assert/strict';

class Element {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.className = '';
    this.textContent = '';
    this.handlers = new Map();
    this.attributes = new Map();
    this.hidden = false;
    this.disabled = false;
    this.type = '';
    this.value = '';
  }

  setAttribute(key, value) {
    this.attributes.set(key, value);
  }

  addEventListener(type, handler) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push(handler);
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  replaceChildren(...nodes) {
    this.children = [...nodes];
  }

  click() {
    for (const handler of this.handlers.get('click') ?? []) handler({ stopPropagation() {} });
  }
}

const ids = [
  'lobby',
  'lobby-status',
  'name',
  'room',
  'timer',
  'players',
  'start',
  'create',
  'join',
  'offline',
  'game',
  'turn',
  'pool',
  'meld',
  'clock',
  'room-tag',
  'board',
  'rack',
  'message',
  'curtain',
  'curtain-name',
  'new-set',
  'auto',
  'to-rack',
  'draw',
  'send',
  'again',
  'curtain-ok',
];

const elements = new Map(ids.map((id) => [id, new Element()]));
globalThis.document = {
  getElementById: (id) => {
    if (!elements.has(id)) throw new Error(`missing element: ${id}`);
    return elements.get(id);
  },
  createElement: (tag) => new Element(tag),
};

await import('../static/js/main.js');

const el = (id) => elements.get(id);

// Lobby first.
assert.equal(el('lobby').hidden, false, 'the lobby is visible on load');
assert.equal(el('game').hidden, true, 'the game is hidden until it starts');

// Play here starts a local game behind the curtain.
el('name').value = 'Ana';
el('offline').click();
assert.equal(el('game').hidden, false, 'the game screen replaces the lobby');
assert.match(el('curtain-name').textContent, /Pass the device to (Ana|Player 2)/, 'the curtain names the player on turn');
assert.equal(el('curtain').hidden, false, 'the curtain starts visible');
assert.equal(el('rack').children.length, 14, 'the player on turn gets 14 tiles');
assert.equal(el('board').children.length, 0, 'the table starts empty');
assert.match(el('meld').textContent, /30/, 'the first meld requirement is shown');

el('curtain-ok').click();
assert.equal(el('curtain').hidden, true, 'ready hides the curtain');

// Selecting a tile and creating a set moves it out of the rack.
const firstTile = el('rack').children[0];
assert.match(firstTile.children[0].textContent, /^\d*$/, 'a tile shows its number, or nothing for a joker icon');
assert.ok(firstTile.attributes.get('aria-label'), 'a tile carries a readable label');
firstTile.click();
assert.match(el('rack').children[0].className, /selected/, 'clicking selects the tile');
el('new-set').click();
assert.equal(el('board').children.length, 1, 'a new set appears on the table');
assert.equal(el('rack').children.length, 13, 'the tile leaves the rack');
assert.match(el('board').children[0].className, /draft/, 'the set is marked as a draft');

// A tile from the rack can go back.
el('board').children[0].children[0].click();
el('to-rack').click();
assert.equal(el('board').children.length, 0, 'the empty draft set disappears');
assert.equal(el('rack').children.length, 14, 'the tile returns to the rack');

// An invalid meld is rejected by the host and keeps the working table.
el('rack').children[0].click();
el('rack').children[1].click();
el('new-set').click();
el('send').click();
assert.match(el('message').textContent, /valid|30/i, 'the host rejects an invalid meld');
assert.equal(el('board').children.length, 1, 'the rejected set stays on the working table');

// Drawing ends the turn and passes the device.
const beforeTurn = el('curtain-name').textContent;
el('draw').click();
assert.equal(el('curtain').hidden, false, 'the curtain returns after a draw');
assert.notEqual(el('curtain-name').textContent, beforeTurn, 'the next player is named');
assert.match(el('curtain-name').textContent, /Pass the device to (Ana|Player 2)/, 'the curtain names the next player');

console.log('ui checks passed');
