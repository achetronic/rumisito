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
  'turn',
  'pool',
  'meld',
  'board',
  'rack',
  'message',
  'curtain',
  'curtain-name',
  'curtain-ok',
  'new-set',
  'to-rack',
  'draw',
  'send',
];

const elements = new Map(ids.map((id) => [id, new Element()]));
globalThis.document = {
  getElementById: (id) => {
    if (!elements.has(id)) throw new Error(`missing element: ${id}`);
    return elements.get(id);
  },
  createElement: (tag) => new Element(tag),
};

globalThis.location = { hash: '' };

await import('../static/js/main.js');

const el = (id) => elements.get(id);

// Curtain shows the first player and hides the board.
assert.match(el('curtain-name').textContent, /Pass the device to Player \d/, 'the curtain names the first player');
assert.equal(el('curtain').hidden, false, 'the curtain starts visible');

// Ready: reveal the table.
el('curtain-ok').click();
assert.equal(el('curtain').hidden, true, 'ready hides the curtain');
assert.equal(el('rack').children.length, 14, 'the rack holds 14 tiles');
assert.equal(el('board').children.length, 0, 'the table starts empty');
assert.match(el('meld').textContent, /30/, 'the first meld requirement is shown');

// Tiles are rendered with a face and are clickable.
const rackTile = () => el('rack').children[0];
assert.match(rackTile().textContent, /^(\d+|★)$/, 'a tile shows a number or a joker mark');
rackTile().click();
assert.match(el('rack').children[0].className, /selected/, 'clicking a tile selects it');

// New set moves the selected tile out of the rack.
el('new-set').click();
assert.equal(el('board').children.length, 1, 'a new set appears on the table');
assert.equal(el('rack').children.length, 13, 'the tile leaves the rack');

// Back to rack returns a tile that came from the rack.
const draftSet = el('board').children[0];
draftSet.children[0].click();
el('to-rack').click();
assert.equal(el('board').children.length, 0, 'the empty draft set disappears');
assert.equal(el('rack').children.length, 14, 'the tile comes back to the rack');

// Drawing ends the turn and passes the device.
const currentPlayer = el('curtain-name').textContent;
el('draw').click();
assert.notEqual(el('curtain-name').textContent, currentPlayer, 'drawing passes the turn to the next player');
assert.match(el('curtain-name').textContent, /Pass the device to Player \d/, 'the curtain names the next player');
el('curtain-ok').click();
assert.equal(el('rack').children.length, 14, 'the next player gets a fresh rack');

// Send with an invalid meld is rejected with a message.
const twoTiles = el('rack').children.slice(0, 2);
twoTiles[0].click();
twoTiles[1].click();
el('new-set').click();
el('send').click();
assert.match(el('message').textContent, /not valid|30/i, 'the host rejects an invalid play');
assert.equal(el('board').children.length, 1, 'the invalid set stays on the working table');

console.log('ui checks passed');
