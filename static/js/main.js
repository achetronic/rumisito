import { RoomSession } from './session.js';
import { arrange } from './arrange.js';
import { generateRoomCode } from './crypto.js';
import { saveName, storedName } from './profile.js';
import { detectLang, setLang, t } from './i18n.js';
import { createView } from './ui.js';

setLang(detectLang());

const state = {
  name: storedName(),
  room: '',
  timer: '',
  statusKey: 'conn.offline',
  connKind: 'idle',
  isHost: false,
  showSummary: false,
  snap: null,
  working: { sets: [], rack: [] },
  originalTableIds: new Set(),
  selection: new Set(),
  message: '',
  curtain: '',
  sort: null,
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

function parseTimer(raw) {
  if (raw === '' || raw === null || raw === undefined) return 60;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 60;
}

const handlers = {
  onCreate({ name, room, timer }) {
    const chosen = name || storedName() || 'Player';
    if (name) saveName(name);
    state.name = chosen;
    state.isHost = true;
    state.room = room || generateRoomCode();
    state.timer = String(parseTimer(timer || state.timer));
    session.host(state.room, { name: chosen, avatar: '' }, { timerSeconds: parseTimer(timer || state.timer) });
    view.render(state);
  },
  onJoin({ name, room }) {
    const chosen = name || storedName() || 'Guest';
    if (name) saveName(name);
    state.name = chosen;
    state.isHost = false;
    state.room = room || state.room;
    state.statusKey = 'conn.connecting';
    session.join(state.room, { name: chosen, avatar: '' });
    view.render(state);
  },
  onOffline({ name }) {
    const chosen = name || storedName() || 'Player';
    if (name) saveName(name);
    state.name = chosen;
    state.isHost = true;
    state.room = '';
    session.playOffline([chosen, 'Player 2']);
  },
  onStart() {
    session.startGame();
  },
  onAgain() {
    state.showSummary = false;
    session.startGame();
  },
  onCloseSummary() {
    state.showSummary = false;
    view.render(state);
  },
  onTile(tile) {
    if (!myTurn()) return;
    if (state.selection.has(tile.id)) state.selection.delete(tile.id);
    else state.selection.add(tile.id);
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
  onNewSet() {
    if (!myTurn() || state.selection.size === 0) return;
    const taken = takeSelected();
    state.working.sets.push({ tiles: taken });
    state.message = '';
    view.render(state);
  },
  onSet(index) {
    if (!myTurn() || state.selection.size === 0) return;
    const target = state.working.sets[index];
    const taken = takeSelected();
    if (taken.length === 0) return;
    target.tiles.push(...taken);
    if (!state.working.sets.includes(target)) state.working.sets.push(target);
    state.message = '';
    view.render(state);
  },
  onAuto() {
    if (!myTurn()) return;
    const fromRack = state.working.rack.filter((tile) => state.selection.has(tile.id));
    const tableTiles = state.working.sets.flatMap((set) => set.tiles);
    const sets = arrange([...tableTiles, ...fromRack]);
    if (!sets) {
      state.message = t('msg.cannotArrange');
      view.render(state);
      return;
    }
    state.working.sets = sets.map((tiles) => ({ tiles }));
    state.working.rack = state.working.rack.filter((tile) => !state.selection.has(tile.id));
    state.selection.clear();
    state.message = '';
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
