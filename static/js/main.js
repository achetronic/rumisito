import { RoomSession } from './session.js';
import { moveTile } from './rack.js';
import { generateRoomCode } from './crypto.js';
import { saveAvatar, saveName, storedAvatar, storedName } from './profile.js';
import { detectLang, getLang, setLang, t } from './i18n.js';
import { createView } from './ui/view.js';

setLang(detectLang());

function storedRackMode() {
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('rumisito_rack_mode') : null;
  if (stored === 'scroll' || stored === 'drawer') return stored;
  const narrow = typeof window !== 'undefined' && window.innerWidth <= 720;
  return narrow ? 'drawer' : 'scroll';
}

const state = {
  name: storedName(),
  avatar: storedAvatar(),
  room: '',
  lang: getLang(),
  statusKey: 'conn.offline',
  connKind: 'idle',
  isHost: false,
  showSummary: false,
  local: false,
  mode: 'online',
  localPlayers: 2,
  rackMode: storedRackMode(),
  rules: { timerOn: false, timerSeconds: '60' },
  snap: null,
  working: { sets: [], rack: [] },
  originalTableIds: new Set(),
  selection: new Set(),
  message: '',
  curtain: '',
  sort: null,
  history: [],
  turnSnapshot: null,
};

const session = new RoomSession({
  onState: adoptState,
  onConn: (key, kind) => {
    state.statusKey = key;
    state.connKind = kind || 'ok';
    view.render(state);
  },
  onToast: (key) => {
    state.message = t(key, { room: state.room });
    view.render(state);
  },
});

function parseSeconds(raw) {
  if (raw === '' || raw === null || raw === undefined) return 60;
  const value = Number(raw);
  if (!Number.isFinite(value)) return 60;
  return Math.min(600, Math.max(5, Math.floor(value)));
}

function timerSeconds() {
  return state.rules.timerOn ? parseSeconds(state.rules.timerSeconds) : 0;
}

function playerName(raw) {
  const chosen = (raw || state.name || '').trim().slice(0, 16) || t('common.defaultPlayerName');
  if (chosen !== state.name) {
    state.name = chosen;
    saveName(chosen);
  }
  return chosen;
}

function adoptState(snap) {
  const previous = state.snap;
  state.snap = snap;
  if (!snap.started) {
    view.render(state);
    return;
  }
  const fresh = !previous || previous.stamp !== snap.stamp;
  if (fresh) {
    state.originalTableIds = new Set(snap.table.flat().map((tile) => tile.id));
    state.working = {
      sets: snap.table.filter((set) => set.length > 0).map((tiles) => ({ tiles: tiles.slice() })),
      rack: state.sort ? sortRack(snap.rack, state.sort) : snap.rack.slice(),
    };
    state.selection.clear();
    state.message = '';
    state.history = [];
    state.turnSnapshot = serializeWorking();
    state.showSummary = Boolean(snap.ended);
    if (session.offline && (!previous || previous.you !== snap.you || !previous.started)) {
      state.curtain = t('game.curtain', { name: snap.players[snap.you].name });
    }
  }
  view.render(state);
}

function sortRack(rack, mode) {
  const jokerRank = (tile) => (tile.joker ? 1 : 0);
  const list = rack.slice();
  if (mode === 'groups') {
    list.sort((a, b) => jokerRank(a) - jokerRank(b) || a.num - b.num || a.color - b.color || a.id - b.id);
  } else {
    list.sort((a, b) => jokerRank(a) - jokerRank(b) || a.color - b.color || a.num - b.num || a.id - b.id);
  }
  return list;
}

function tileLookup() {
  const byId = new Map();
  for (const set of state.working.sets) for (const tile of set.tiles) byId.set(tile.id, tile);
  for (const tile of state.working.rack) byId.set(tile.id, tile);
  return byId;
}

function serializeWorking() {
  return {
    rack: state.working.rack.map((tile) => tile.id),
    sets: state.working.sets.map((set) => set.tiles.map((tile) => tile.id)),
  };
}

function pushHistory() {
  state.history.push(serializeWorking());
  if (state.history.length > 100) state.history.shift();
}

function applyLayout(layout, { record = true } = {}) {
  const byId = tileLookup();
  const rackTiles = layout.rack.map((id) => byId.get(id)).filter(Boolean);
  const setsTiles = layout.sets.map((ids) => ids.map((id) => byId.get(id)).filter(Boolean)).filter((tiles) => tiles.length > 0);
  if (rackTiles.some((tile) => state.originalTableIds.has(tile.id))) {
    state.message = t('msg.tableTilesStay');
    view.render(state);
    return;
  }
  if (record) pushHistory();
  state.working.rack = rackTiles;
  state.working.sets = setsTiles.map((tiles) => ({ tiles }));
  state.selection.clear();
  state.message = '';
  view.render(state);
}

function myTurn() {
  const snap = state.snap;
  return Boolean(snap?.started && !snap.ended && snap.turn === snap.you && !state.curtain);
}

function takeSelected() {
  const ids = new Set(state.selection);
  const taken = [
    ...state.working.sets.flatMap((set) => set.tiles.filter((tile) => ids.has(tile.id))),
    ...state.working.rack.filter((tile) => ids.has(tile.id)),
  ];
  state.working.sets = state.working.sets
    .map((set) => ({ tiles: set.tiles.filter((tile) => !ids.has(tile.id)) }))
    .filter((set) => set.tiles.length > 0);
  state.working.rack = state.working.rack.filter((tile) => !ids.has(tile.id));
  state.selection.clear();
  return taken;
}

function pushProfile() {
  session.updateProfile({ name: state.name, avatar: state.avatar });
}

const handlers = {
  onCreate({ name, room }) {
    const chosen = playerName(name);
    state.isHost = true;
    state.local = false;
    state.room = room || generateRoomCode();
    session.host(state.room, { name: chosen, avatar: state.avatar }, { timerSeconds: timerSeconds() });
    view.render(state);
  },
  onJoin({ name, room }) {
    const chosen = playerName(name);
    state.isHost = false;
    state.local = false;
    state.room = room || state.room;
    state.statusKey = 'conn.connecting';
    session.join(state.room, { name: chosen, avatar: state.avatar });
    view.render(state);
  },
  onMode(mode) {
    state.mode = mode;
    state.local = mode === 'local';
    if (mode === 'local') {
      const count = state.localPlayers;
      const names = Array.from({ length: count }, (_, i) => t('player.localN', { n: i + 1 }));
      state.isHost = true;
      state.room = '';
      state.snap = null;
      session.playLocal(names);
    } else {
      session.reset();
      state.isHost = false;
      state.room = '';
      state.snap = null;
      state.statusKey = 'conn.offline';
      state.connKind = 'idle';
    }
    view.render(state);
  },
  onLocalPlayers(count) {
    if (count < 2 || count > 4) return;
    state.localPlayers = count;
    if (state.mode === 'local') {
      const names = Array.from({ length: count }, (_, i) => t('player.localN', { n: i + 1 }));
      state.snap = null;
      session.playLocal(names);
    }
    view.render(state);
  },
  onReady() {
    session.sendReady();
  },
  onRackMode(mode) {
    if (mode !== 'scroll' && mode !== 'drawer') return;
    state.rackMode = mode;
    if (typeof localStorage !== 'undefined') localStorage.setItem('rumisito_rack_mode', mode);
    view.render(state);
  },
  onAgain() {
    state.showSummary = false;
    session.startGame();
  },
  onCloseSummary() {
    state.showSummary = false;
    view.render(state);
  },
  onResetMatch() {
    state.showSummary = false;
    session.resetMatch();
    view.render(state);
  },
  onName(name) {
    playerName(name);
    pushProfile();
    view.render(state);
  },
  onAvatar(emoji) {
    state.avatar = emoji;
    saveAvatar(emoji);
    pushProfile();
    view.render(state);
  },
  onLanguage(lang) {
    setLang(lang);
    state.lang = getLang();
    view.render(state);
  },
  onTimerToggle(on) {
    state.rules.timerOn = Boolean(on);
    session.setTimer(timerSeconds());
    view.render(state);
  },
  onTimerSeconds(value) {
    state.rules.timerSeconds = String(parseSeconds(value));
    session.setTimer(timerSeconds());
    view.render(state);
  },
  onTile(tile) {
    if (!myTurn()) return;
    if (state.selection.has(tile.id)) state.selection.delete(tile.id);
    else state.selection.add(tile.id);
    view.render(state);
  },
  onNewSet() {
    if (!myTurn() || state.selection.size === 0) return;
    pushHistory();
    const taken = takeSelected();
    state.working.sets.push({ tiles: taken });
    state.message = '';
    view.render(state);
  },
  onSet(index) {
    if (!myTurn() || state.selection.size === 0) return;
    pushHistory();
    const target = state.working.sets[index];
    const taken = takeSelected();
    if (taken.length === 0) return;
    target.tiles.push(...taken);
    if (!state.working.sets.includes(target)) state.working.sets.push(target);
    state.message = '';
    view.render(state);
  },
  onLayout(layout) {
    if (!myTurn()) return;
    applyLayout({
      rack: layout.rack.map((tile) => tile.id),
      sets: layout.sets.map((list) => list.map((tile) => tile.id)),
    });
  },
  onUndo() {
    if (!myTurn() || state.history.length === 0) return;
    const previous = state.history[state.history.length - 1];
    applyLayout(previous, { record: false });
    state.history.pop();
  },
  onCancel() {
    if (!myTurn() || !state.turnSnapshot) return;
    applyLayout(state.turnSnapshot, { record: false });
    state.history = [];
  },
  onReorder(from, to) {
    if (!myTurn()) return;
    pushHistory();
    state.working.rack = moveTile(state.working.rack, from, to);
    state.sort = null;
    view.render(state);
  },
  onSortRuns() {
    state.sort = 'runs';
    state.working.rack = sortRack(state.working.rack, 'runs');
    view.render(state);
  },
  onSortGroups() {
    state.sort = 'groups';
    state.working.rack = sortRack(state.working.rack, 'groups');
    view.render(state);
  },
  onToRack() {
    if (!myTurn() || state.selection.size === 0) return;
    const ids = new Set([...state.selection].filter((id) => !state.originalTableIds.has(id)));
    if (ids.size === 0) {
      state.message = t('msg.tableTilesStay');
      view.render(state);
      return;
    }
    pushHistory();
    const moved = state.working.sets.flatMap((set) => set.tiles.filter((tile) => ids.has(tile.id)));
    state.working.sets = state.working.sets
      .map((set) => ({ tiles: set.tiles.filter((tile) => !ids.has(tile.id)) }))
      .filter((set) => set.tiles.length > 0);
    state.working.rack.push(...moved);
    state.selection.clear();
    state.message = '';
    view.render(state);
  },
  onDraw() {
    if (!myTurn()) return;
    session.sendIntent({ type: 'draw' });
  },
  onSend() {
    if (!myTurn()) return;
    const sets = state.working.sets
      .filter((set) => set.tiles.length > 0)
      .map((set) => set.tiles.map((tile) => ({ id: tile.id })));
    session.sendIntent({ type: 'play', sets });
  },
  onCurtainOk() {
    state.curtain = '';
    view.render(state);
  },
};

const view = createView(handlers);
view.render(state);
// unref keeps Node test runs from hanging; browsers return a number.
const clockTimer = setInterval(() => view.tick(state), 500);
clockTimer?.unref?.();
