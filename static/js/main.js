import { RoomEngine } from './engine.js';
import { createView } from './ui.js';

const ERRORS = {
  'meld-too-small': 'The first meld must add up to at least 30 points.',
  'meld-first': 'You cannot touch the table before your first meld.',
  'bad-set': 'A set on the table is not valid.',
  'table-tile-removed': 'Tiles on the table must stay on the table.',
  'no-rack-tile': 'Play at least one tile from your rack.',
  'duplicate-tile': 'A tile appears twice.',
  'tile-not-available': 'That tile is not available.',
  'empty-move': 'Play something or draw a tile.',
  'not-your-turn': 'It is not your turn.',
  'not-started': 'The game has not started.',
};

const engine = new RoomEngine();
engine.setTurnTimer(0);
engine.addPlayer('p0', 'Player 1');
engine.addPlayer('p1', 'Player 2');
engine.startGame();

const state = {
  engine,
  working: { sets: [], rack: [] },
  originalTableIds: new Set(),
  selection: new Set(),
  message: '',
  curtain: '',
  ended: null,
};

function beginTurn() {
  state.originalTableIds = new Set(engine.table.flat().map((tile) => tile.id));
  state.working = {
    sets: engine.table.map((set) => ({ tiles: set.slice() })),
    rack: engine.currentPlayer().rack.slice(),
  };
  state.selection.clear();
  state.message = '';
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

function newTurn() {
  beginTurn();
  state.curtain = `Pass the device to ${engine.currentPlayer().name}`;
}

function finish(ended) {
  state.ended = ended;
  state.message = `${engine.players[ended.winner].name} emptied the rack.`;
  state.curtain = `${engine.players[ended.winner].name} wins: ${ended.scores.join(' / ')}`;
}

const handlers = {
  onTile(tile) {
    if (state.ended || state.curtain) return;
    if (state.selection.has(tile.id)) state.selection.delete(tile.id);
    else state.selection.add(tile.id);
    view.render(state);
  },
  onNewSet() {
    if (state.ended || state.curtain || state.selection.size === 0) return;
    const taken = takeSelected();
    state.working.sets.push({ tiles: taken });
    state.message = '';
    view.render(state);
  },
  onSet(index) {
    if (state.ended || state.curtain || state.selection.size === 0) return;
    const target = state.working.sets[index];
    const taken = takeSelected();
    if (taken.length === 0) return;
    target.tiles.push(...taken);
    if (!state.working.sets.includes(target)) state.working.sets.push(target);
    state.message = '';
    view.render(state);
  },
  onToRack() {
    if (state.ended || state.curtain || state.selection.size === 0) return;
    const ids = new Set([...state.selection].filter((id) => !state.originalTableIds.has(id)));
    if (ids.size === 0) {
      state.message = 'Tiles already on the table cannot go back to the rack.';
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
    if (state.ended || state.curtain) return;
    const result = engine.applyDraw(engine.turn);
    if (!result.ok) {
      state.message = ERRORS[result.error] ?? result.error;
      view.render(state);
      return;
    }
    if (result.ended) {
      finish(result.ended);
    } else {
      newTurn();
    }
    view.render(state);
  },
  onSend() {
    if (state.ended || state.curtain) return;
    const sets = state.working.sets
      .filter((set) => set.tiles.length > 0)
      .map((set) => set.tiles.map((tile) => ({ id: tile.id })));
    const result = engine.applyPlay(engine.turn, sets);
    if (!result.ok) {
      state.message = ERRORS[result.error] ?? result.error;
      view.render(state);
      return;
    }
    if (result.ended) {
      finish(result.ended);
    } else {
      newTurn();
    }
    view.render(state);
  },
  onCurtainOk() {
    if (state.ended) {
      state.ended = null;
      engine.startGame();
    }
    beginTurn();
    state.curtain = '';
    view.render(state);
  },
};

const view = createView(handlers);
beginTurn();
state.curtain = `Pass the device to ${engine.currentPlayer().name}`;
view.render(state);
