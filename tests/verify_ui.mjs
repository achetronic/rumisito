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
    this.checked = false;
    this.type = '';
    this.value = '';
    this.style = {};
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
    for (const handler of this.handlers.get('change') ?? []) handler({ target: this });
  }
}

const ids = [
  'brand-name',
  'splash',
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
  'avatar-btn',
  'name',
  'player-hint',
  'emoji-picker',
  'lang-label',
  'lang-seg',
  'lang-es',
  'lang-en',
  'timer-label',
  'timer-on',
  'turn-seconds',
  'mode-seg',
  'mode-online',
  'mode-local',
  'online-block',
  'local-block',
  'local-note',
  'local-players-label',
  'rack-label',
  'rack-seg',
  'rack-scroll',
  'rack-drawer',
  'rack-handle',
  'rack-dim',
  'players-seg',
  'players-2',
  'players-3',
  'players-4',
  'ready-btn',
  'about-btn',
  'about-modal',
  'about-title',
  'about-handle',
  'roster',
  'roster-title',
  'roster-content',
  'close-roster',
  'roster-btn',
  'settings-btn',
  'board',
  'board-canvas',
  'center-btn',
  'board-hint',
  'place-bar',
  'dock',
  'dock-actions',
  'rack-tools',
  'turn-pill',
  'turn-avatar',
  'turn-text',
  'turn-timer',
  'rack',
  'sort-runs',
  'sort-groups',
  'pool-count',
  'new-set',
  'to-rack',
  'undo',
  'cancel',
  'draw',
  'send',
  'curtain',
  'curtain-name',
  'curtain-ok',
  'toast',
  'toast-text',
  'toast-close',
  'summary',
  'summary-title',
  'summary-scores',
  'summary-again',
  'summary-reset',
  'summary-close',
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
  documentElement: new Element('html'),
};

await import('../static/js/main.js');

const el = (id) => elements.get(id);

// Panel and tabs.
assert.equal(el('dock').classList.contains('hidden'), true, 'the dock is hidden until a game starts');
assert.equal(el('roster-btn').classList.contains('hidden'), true, 'the roster button stays hidden until a game starts');
assert.equal(el('place-bar').classList.contains('hidden'), true, 'the place bar is hidden until a game starts');
assert.match(el('brand-name').textContent, /Rumisito/);
assert.equal(el('settings').classList.contains('hidden'), false, 'the settings panel starts open');

el('tab-player').click();
assert.equal(el('panel-player').classList.contains('hidden'), false, 'the player tab opens its panel');
assert.equal(el('panel-room').classList.contains('hidden'), true, 'the room panel hides');

// Emoji picker.
assert.equal(el('emoji-picker').children.length, 32, 'the emoji picker is filled');
assert.equal(el('emoji-picker').classList.contains('hidden'), true, 'the picker starts closed');
el('avatar-btn').click();
assert.equal(el('emoji-picker').classList.contains('hidden'), false, 'tapping the avatar opens the picker');
el('emoji-picker').children[2].click();
assert.equal(el('avatar-btn').textContent, '🦊', 'picking an emoji updates the avatar');
assert.equal(el('emoji-picker').classList.contains('hidden'), true, 'the picker closes after picking');

// Language switch.
el('lang-es').click();
assert.equal(el('panel-title').textContent, 'Ajustes', 'the language switch translates the panel');
el('lang-en').click();
assert.equal(el('panel-title').textContent, 'Settings', 'switching back restores English');

// Rack mode selector in the player tab.
el('tab-player').click();
assert.match(el('rack-drawer').className, /active/, 'drawer is the default rack mode');
el('rack-scroll').click();
assert.match(el('rack-scroll').className, /active/, 'scroll rack mode can be selected');
el('rack-drawer').click();
assert.match(el('rack-drawer').className, /active/, 'drawer rack mode can be selected again');
assert.match(el('rack-scroll').className, /^seg$/, 'the other mode loses the active class');

// Rules tab holds only the turn timer switch.
el('tab-rules').click();
assert.equal(el('panel-rules').classList.contains('hidden'), false, 'the rules tab opens its panel');
assert.ok(el('timer-on'), 'the rules tab keeps the turn timer switch');

// Room tab: online by default, local mode with player count and ready button.
el('tab-room').click();
assert.equal(el('online-block').classList.contains('hidden'), false, 'online block shows by default');
assert.equal(el('local-block').classList.contains('hidden'), true, 'local block starts hidden');
el('mode-local').click();
assert.equal(el('online-block').classList.contains('hidden'), true, 'local mode hides the online block');
assert.equal(el('local-block').classList.contains('hidden'), false, 'local mode shows the local block');
assert.match(el('local-note').textContent, /turn-based game on the same device/, 'the local note explains the mode');
assert.match(el('players-2').className, /active/, 'two players is the default');
assert.equal(el('dock').classList.contains('hidden'), false, 'the dock shows in the local lobby');
assert.equal(el('ready-btn').classList.contains('hidden'), false, 'the ready button shows in the local lobby');
assert.equal(el('rack').classList.contains('hidden'), true, 'the rack stays hidden until the deal');
assert.match(el('ready-btn').textContent, /Ready/, 'the ready button is labelled');
el('ready-btn').click();
assert.match(el('ready-btn').textContent, /1\/2/, 'the first local player is ready');
el('ready-btn').click();
assert.equal(el('ready-btn').classList.contains('hidden'), true, 'the ready button hides once the game starts');
assert.equal(el('rack').classList.contains('hidden'), false, 'the rack appears with the game');
assert.equal(el('place-bar').classList.contains('hidden'), false, 'the place bar appears with the game');
assert.equal(el('settings').classList.contains('hidden'), true, 'the settings panel closes when the game starts');
assert.match(el('curtain-name').textContent, /Pass the device to/, 'the curtain names the player on turn');
assert.equal(el('rack').children.length, 14, 'the player on turn gets 14 tiles');
assert.match(el('turn-text').textContent, /^(Player|Jugador) \d$/, 'the turn pill names the local player on turn');
assert.doesNotMatch(el('turn-text').textContent, /Your turn/, 'a local game never says Your turn');
assert.equal(el('turn-pill').classList.contains('hidden'), false, 'the turn pill shows while playing');
assert.match(el('pool-count').textContent, /^\d+$/, 'the pool count sits on the draw pile');

el('curtain-ok').click();
assert.equal(el('curtain').hidden, true, 'ready hides the curtain');
assert.equal(el('roster-btn').classList.contains('hidden'), false, 'the roster button shows once the game starts');
assert.equal(el('turn-avatar').textContent, '👶🏻', 'the turn pill falls back to the white baby head');

// Drawer mode: handle shows, tap opens the drawer, tap again closes it.
assert.equal(el('rack-handle').classList.contains('hidden'), false, 'the rack handle shows in drawer mode');
assert.equal(el('rack-dim').classList.contains('hidden'), true, 'the backdrop starts hidden');
el('rack-handle').click();
assert.equal(el('dock').classList.contains('open'), true, 'tapping the handle opens the drawer');
assert.equal(el('rack-dim').classList.contains('hidden'), false, 'the backdrop shows behind the drawer');
el('rack-handle').click();
assert.equal(el('dock').classList.contains('open'), false, 'tapping again closes the drawer');

// Rack reorder helpers.
{
  const { moveTile, slotForX } = await import('../static/js/rack.js');
  assert.deepEqual(moveTile(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd'], 'dragging forwards reorders the rack');
  assert.deepEqual(moveTile(['a', 'b', 'c', 'd'], 3, 1), ['a', 'd', 'b', 'c'], 'dragging backwards reorders the rack');
  assert.deepEqual(moveTile(['a', 'b'], 1, 1), ['a', 'b'], 'dropping on the same slot changes nothing');
  assert.equal(slotForX([10, 60, 110], 58), 1, 'the nearest tile centre wins');
  assert.equal(slotForX([10, 60, 110], 2), 0, 'the left edge maps to the first slot');
  assert.equal(slotForX([10, 60, 110], 300), 2, 'the right edge maps to the last slot');
}

// Sorting the rack.
el('sort-groups').click();
assert.match(el('sort-groups').className, /active/, 'the groups button shows as active');
const numbers = el('rack').children
  .filter((tile) => !tile.className.includes('joker'))
  .map((tile) => Number(tile.children[0].textContent));
assert.deepEqual(numbers, [...numbers].sort((a, b) => a - b), 'groups sort puts numbers in ascending order');
el('sort-runs').click();
assert.match(el('sort-runs').className, /active/, 'the runs button shows as active');

// Build and undo a draft set.
const firstTile = el('rack').children[0];
assert.match(firstTile.children[0].textContent, /^\d*$/, 'a tile shows its number, or nothing for a joker');
firstTile.click();
assert.match(el('rack').children[0].className, /selected/, 'clicking selects the tile');
el('new-set').click();
assert.equal(el('board-canvas').children.length, 1, 'a new set appears on the table');
assert.equal(el('rack').children.length, 13, 'the tile leaves the rack');
assert.match(el('board-canvas').children[0].className, /draft/, 'the set is marked as a draft');
assert.equal(el('send').disabled, false, 'Play stays enabled once a rack tile is on the table');
el('board-canvas').children[0].children[0].click();
el('to-rack').click();
assert.equal(el('board-canvas').children.length, 0, 'the empty draft set disappears');
assert.equal(el('rack').children.length, 14, 'the tile returns to the rack');
assert.equal(el('send').disabled, true, 'Play disables again when no rack tile is on the table');

// Undo and cancel restore working changes.
el('rack').children[0].click();
el('new-set').click();
assert.equal(el('board-canvas').children.length, 1, 'a draft set exists before undo');
el('undo').click();
assert.equal(el('board-canvas').children.length, 0, 'undo removes the last change');
assert.equal(el('rack').children.length, 14, 'undo returns the tile to the rack');
el('rack').children[0].click();
el('new-set').click();
el('cancel').click();
assert.equal(el('board-canvas').children.length, 0, 'cancel restores the turn snapshot');

// Invalid meld rejected by the host.
el('rack').children[0].click();
el('rack').children[1].click();
el('new-set').click();
assert.equal(el('send').disabled, false, 'Play is enabled after building the sets without reselecting');
el('send').click();
assert.match(el('toast-text').textContent, /valid|30/i, 'the host rejects an invalid meld');
assert.equal(el('toast').classList.contains('hidden'), false, 'the rejection shows as a toast');
assert.equal(el('board-canvas').children.length, 1, 'the rejected set stays on the working table');

// Drawing passes the device.
const beforeTurn = el('curtain-name').textContent;
el('draw').click();
assert.equal(el('curtain').hidden, false, 'the curtain returns after a draw');
assert.notEqual(el('curtain-name').textContent, beforeTurn, 'the next player is named');

// Roster with scores.
el('roster-btn').click();
assert.equal(el('roster').classList.contains('hidden'), false, 'the roster opens');
const rosterItems = el('roster-content').children.filter((child) => child.className.includes('roster-item'));
assert.equal(rosterItems.length, 2, 'the roster lists both players');
const rosterText = (node) => [node.textContent, ...node.children.map(rosterText)].join(' ');
const rosterNodes = (node) => [node, ...node.children.flatMap(rosterNodes)];
assert.match(rosterText(el('roster-content')), /\d+ tiles/, 'the roster shows the remaining tiles');
assert.ok(rosterNodes(el('roster-content')).some((node) => node.className.includes('dot')), 'a dot marks players who have not opened yet');

// About modal.
el('about-btn').click();
assert.equal(el('about-modal').classList.contains('hidden'), false, 'the about modal opens');

console.log('ui checks passed');
