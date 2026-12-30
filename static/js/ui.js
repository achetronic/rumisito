import { t } from './i18n.js';

const COLOR_NAMES = ['black', 'blue', 'orange', 'red'];

function tileElement(tile, selected, onTile) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `tile ${tile.joker ? 'joker' : `c${tile.color}`}${selected ? ' selected' : ''}`;
  const face = document.createElement('span');
  face.className = 'face';
  face.textContent = tile.joker ? '' : String(tile.num);
  el.appendChild(face);
  el.setAttribute('aria-label', tile.joker ? 'Joker' : `${COLOR_NAMES[tile.color]} ${tile.num}`);
  el.addEventListener('click', (event) => {
    event.stopPropagation();
    onTile(tile);
  });
  return el;
}

export function createView(handlers) {
  const lobby = document.getElementById('lobby');
  const lobbyStatus = document.getElementById('lobby-status');
  const nameInput = document.getElementById('name');
  const roomInput = document.getElementById('room');
  const timerInput = document.getElementById('timer');
  const players = document.getElementById('players');
  const startButton = document.getElementById('start');
  const createButton = document.getElementById('create');
  const joinButton = document.getElementById('join');
  const offlineButton = document.getElementById('offline');
  const game = document.getElementById('game');
  const barTurn = document.getElementById('turn');
  const barPool = document.getElementById('pool');
  const barMeld = document.getElementById('meld');
  const barClock = document.getElementById('clock');
  const barRoom = document.getElementById('room-tag');
  const board = document.getElementById('board');
  const rack = document.getElementById('rack');
  const message = document.getElementById('message');
  const curtain = document.getElementById('curtain');
  const curtainName = document.getElementById('curtain-name');
  const curtainOk = document.getElementById('curtain-ok');
  const buttons = {
    newSet: document.getElementById('new-set'),
    auto: document.getElementById('auto'),
    toRack: document.getElementById('to-rack'),
    draw: document.getElementById('draw'),
    send: document.getElementById('send'),
    again: document.getElementById('again'),
  };

  createButton.textContent = t('lobby.create');
  joinButton.textContent = t('lobby.join');
  offlineButton.textContent = t('lobby.offline');
  startButton.textContent = t('lobby.start');
  nameInput.placeholder = t('lobby.name');
  roomInput.placeholder = t('lobby.room');
  timerInput.placeholder = t('lobby.timer');
  buttons.newSet.textContent = t('game.newSet');
  buttons.auto.textContent = t('game.auto');
  buttons.toRack.textContent = t('game.backToRack');
  buttons.draw.textContent = t('game.draw');
  buttons.send.textContent = t('game.send');
  buttons.again.textContent = t('game.again');
  curtainOk.textContent = t('game.ready');

  createButton.addEventListener('click', () =>
    handlers.onCreate({ name: nameInput.value.trim(), room: roomInput.value.trim(), timer: timerInput.value.trim() }),
  );
  joinButton.addEventListener('click', () =>
    handlers.onJoin({ name: nameInput.value.trim(), room: roomInput.value.trim() }),
  );
  offlineButton.addEventListener('click', () => handlers.onOffline({ name: nameInput.value.trim() }));
  startButton.addEventListener('click', () => handlers.onStart());
  buttons.newSet.addEventListener('click', () => handlers.onNewSet());
  buttons.auto.addEventListener('click', () => handlers.onAuto());
  buttons.toRack.addEventListener('click', () => handlers.onToRack());
  buttons.draw.addEventListener('click', () => handlers.onDraw());
  buttons.send.addEventListener('click', () => handlers.onSend());
  buttons.again.addEventListener('click', () => handlers.onAgain());
  curtainOk.addEventListener('click', () => handlers.onCurtainOk());

  function setInputs(state) {
    nameInput.value = state.name;
    roomInput.value = state.room;
    timerInput.value = state.timer;
  }

  function clockText(snap) {
    if (!snap?.started || snap.ended || snap.turnTimerSeconds <= 0) return '';
    const left = Math.max(0, Math.ceil((snap.turnEndsAt - Date.now()) / 1000));
    return t('game.clock', { n: left });
  }

  function renderLobby(state) {
    lobby.hidden = false;
    game.hidden = true;
    lobbyStatus.textContent = t(state.statusKey, { room: state.room });
    players.replaceChildren(
      ...(state.snap?.players ?? []).map((player) => {
        const item = document.createElement('li');
        item.textContent = player.name;
        return item;
      }),
    );
    const canStart = state.isHost && (state.snap?.players.length ?? 0) >= 2 && !state.snap?.started;
    startButton.hidden = !state.isHost;
    startButton.disabled = !canStart;
    setInputs(state);
  }

  function renderGame(state) {
    const { snap, working, selection } = state;
    lobby.hidden = true;
    game.hidden = false;

    const yourTurn = snap.started && !snap.ended && snap.turn === snap.you && !state.curtain;
    barTurn.textContent = snap.ended
      ? t('game.wins', { name: snap.players[snap.lastGame.winner].name })
      : yourTurn
        ? t('game.yourTurn')
        : t('game.turnOf', { name: snap.players[snap.turn].name });
    barPool.textContent = t('game.pool', { n: snap.poolCount });
    barMeld.textContent = snap.players[snap.you].hasMeld ? t('game.meldDone') : t('game.meldNeeded');
    barClock.textContent = clockText(snap);
    barRoom.textContent = state.room ? t('game.room', { code: state.room }) : '';

    board.replaceChildren();
    working.sets.forEach((set, index) => {
      const box = document.createElement('div');
      const isDraft = set.tiles.every((tile) => !state.originalTableIds.has(tile.id));
      box.className = `set${isDraft ? ' draft' : ''}`;
      box.addEventListener('click', () => handlers.onSet(index));
      for (const tile of set.tiles) box.appendChild(tileElement(tile, selection.has(tile.id), handlers.onTile));
      board.appendChild(box);
    });

    rack.replaceChildren(...working.rack.map((tile) => tileElement(tile, selection.has(tile.id), handlers.onTile)));

    const hasSelection = selection.size > 0;
    const rackSelected = working.rack.some((tile) => selection.has(tile.id));
    const locked = !yourTurn;
    buttons.newSet.disabled = locked || !hasSelection;
    buttons.auto.disabled = locked || (working.sets.length === 0 && !rackSelected);
    buttons.toRack.disabled = locked || !hasSelection;
    buttons.send.disabled = locked || !rackSelected;
    buttons.draw.disabled = locked;
    buttons.again.hidden = !(snap.ended && state.isHost);
    buttons.again.disabled = !(snap.ended && state.isHost);

    message.textContent = state.message;
    curtain.hidden = !state.curtain;
    curtainName.textContent = state.curtain;
  }

  function render(state) {
    if (state.snap?.started) renderGame(state);
    else renderLobby(state);
  }

  function tick(state) {
    barClock.textContent = clockText(state.snap);
  }

  return { render, tick };
}
