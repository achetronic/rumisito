import assert from 'node:assert/strict';

class Element {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this._className = '';
    this.textContent = '';
    this.handlers = new Map();
    this.attributes = new Map();
    this.hidden = false;
    this.disabled = false;
    this.type = '';
    this.value = '';
  }

  get className() {
    return this._className;
  }

  set className(value) {
    this._className = String(value);
  }

  get classList() {
    const self = this;
    const set = () => new Set(self._className.split(' ').filter(Boolean));
    const write = (next) => {
      self._className = [...next].join(' ');
    };
    return {
      toggle(name, force) {
        const current = set();
        const want = force === undefined ? !current.has(name) : force;
        if (want) current.add(name);
        else current.delete(name);
        write(current);
        return want;
      },
      add(name) {
        const current = set();
        current.add(name);
        write(current);
      },
      remove(name) {
        const current = set();
        current.delete(name);
        write(current);
      },
      contains(name) {
        return set().has(name);
      },
    };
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
  'brand-name',
  'pool-count',
  'meld-state',
  'settings',
  'panel-title',
  'close-settings',
  'tab-room',
  'tab-player',
  'tab-rules',
  'panel-room',
  'panel-player',
  'panel-rules',
  'role-seg',
  'role-host',
  'role-peer',
  'room',
  'connect',
  'conn-dot',
  'lobby-status',
  'players-label',
  'players',
  'offline',
  'start',
  'name',
  'timer',
  'roster',
  'roster-title',
  'roster-content',
  'close-roster',
  'roster-btn',
  'settings-btn',
  'turn-pill',
  'turn-text',
  'turn-timer',
  'board',
  'board-hint',
  'dock',
  'place-bar',
  'rack',
  'sort-runs',
  'sort-groups',
  'curtain',
  'curtain-name',
  'curtain-ok',
  'toast',
  'summary',
  'summary-title',
  'summary-scores',
  'summary-again',
  'summary-close',
  'new-set',
  'auto',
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
  get activeElement() {
    return null;
  },
};

await import('../static/js/main.js');

const el = (id) => elements.get(id);
const visible = (node) => !node.hidden && !node.classList.contains('hidden');

// Settings panel first, dock hidden.
assert.equal(el('dock').classList.contains('hidden'), true, 'the dock is hidden until a game starts');
assert.equal(el('place-bar').classList.contains('hidden'), true, 'the place bar is hidden until a game starts');
assert.equal(el('turn-pill').classList.contains('hidden'), true, 'the turn pill is hidden until a game starts');
assert.match(el('brand-name').textContent, /Rumisito/, 'the brand shows the name');
assert.equal(el('settings').classList.contains('hidden'), false, 'the room panel starts open');

// Tabs and player tab.
el('tab-player').click();
assert.equal(el('panel-player').classList.contains('hidden'), false, 'the player tab opens its panel');
assert.equal(el('panel-room').classList.contains('hidden'), true, 'the other panels hide');

// Play here starts a local game behind the curtain.
el('name').value = 'Ana';
el('offline').click();
assert.equal(el('dock').classList.contains('hidden'), false, 'the dock appears with the game');
assert.equal(el('settings').classList.contains('hidden'), true, 'the room panel closes when the game starts');
assert.match(el('curtain-name').textContent, /Pass the device to (Ana|Player 2)/, 'the curtain names the player on turn');
assert.equal(el('rack').children.length, 14, 'the player on turn gets 14 tiles');
assert.equal(el('board-hint').classList.contains('hidden'), true, 'the hint hides while playing');
assert.match(el('meld-state').textContent, /30/, 'the meld requirement is shown');
assert.match(el('pool-count').textContent, /^\d+$/, 'the pool count is shown on the draw pile');

el('curtain-ok').click();
assert.equal(el('curtain').hidden, true, 'ready hides the curtain');

// Sorting the rack by groups and by runs.
function rackOrder() {
  return el('rack').children.map((tile) => ({
    joker: tile.className.includes('joker'),
    color: Number((tile.className.match(/ c(\d)/) ?? [])[1] ?? -1),
    num: Number(tile.children[0].textContent || 0),
  }));
}
el('sort-groups').click();
assert.match(el('sort-groups').className, /active/, 'the groups button shows as active');
{
  const order = rackOrder();
  const numbers = order.filter((t) => !t.joker).map((t) => t.num);
  const sorted = [...numbers].sort((a, b) => a - b);
  assert.deepEqual(numbers, sorted, 'groups sort puts equal numbers together in ascending order');
  assert.equal(order.at(-1).joker || order.at(-1).num > 0, true, 'jokers stay at the end');
}
el('sort-runs').click();
assert.match(el('sort-runs').className, /active/, 'the runs button shows as active');
{
  const order = rackOrder();
  const plain = order.filter((t) => !t.joker);
  const byRun = [...plain].sort((a, b) => a.color - b.color || a.num - b.num);
  assert.deepEqual(plain, byRun, 'runs sort puts each colour in ascending order');
}

// Selecting a tile and creating a set moves it out of the rack.
const firstTile = el('rack').children[0];
assert.match(firstTile.children[0].textContent, /^\d*$/, 'a tile shows its number, or nothing for a joker icon');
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
assert.match(el('toast').textContent, /valid|30/i, 'the host rejects an invalid meld');
assert.equal(el('toast').classList.contains('hidden'), false, 'the rejection shows as a toast');
assert.equal(el('board').children.length, 1, 'the rejected set stays on the working table');

// Drawing ends the turn and passes the device.
const beforeTurn = el('curtain-name').textContent;
el('draw').click();
assert.equal(el('curtain').hidden, false, 'the curtain returns after a draw');
assert.notEqual(el('curtain-name').textContent, beforeTurn, 'the next player is named');
assert.match(el('curtain-name').textContent, /Pass the device to (Ana|Player 2)/, 'the curtain names the next player');

// Roster panel lists the players.
el('roster-btn').click();
assert.equal(el('roster').classList.contains('hidden'), false, 'the roster opens');
assert.equal(el('roster-content').children.length, 2, 'the roster lists both local players');

console.log('ui checks passed');
