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
  const buttons = {
    newSet: document.getElementById('new-set'),
    toRack: document.getElementById('to-rack'),
    draw: document.getElementById('draw'),
    send: document.getElementById('send'),
    again: document.getElementById('again'),
  };

  document.getElementById('create').addEventListener('click', () =>
    handlers.onCreate({ name: nameInput.value.trim(), room: roomInput.value.trim(), timer: timerInput.value.trim() }),
  );
  document.getElementById('join').addEventListener('click', () =>
    handlers.onJoin({ name: nameInput.value.trim(), room: roomInput.value.trim() }),
  );
  document.getElementById('offline').addEventListener('click', () =>
    handlers.onOffline({ name: nameInput.value.trim() }),
  );
  startButton.addEventListener('click', () => handlers.onStart());
  buttons.newSet.addEventListener('click', () => handlers.onNewSet());
  buttons.toRack.addEventListener('click', () => handlers.onToRack());
  buttons.draw.addEventListener('click', () => handlers.onDraw());
  buttons.send.addEventListener('click', () => handlers.onSend());
  buttons.again.addEventListener('click', () => handlers.onAgain());
  document.getElementById('curtain-ok').addEventListener('click', () => handlers.onCurtainOk());

  function setInputs(state) {
    nameInput.value = state.name;
    roomInput.value = state.room;
    timerInput.value = state.timer;
  }

  function clockText(snap) {
    if (!snap?.started || snap.ended || snap.turnTimerSeconds <= 0) return '';
    const left = Math.max(0, Math.ceil((snap.turnEndsAt - Date.now()) / 1000));
    return `${left}s`;
  }

  function renderLobby(state) {
    lobby.hidden = false;
    game.hidden = true;
    lobbyStatus.textContent = state.status;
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
      ? `${snap.players[snap.lastGame.winner].name} wins`
      : yourTurn
        ? 'Your turn'
        : `${snap.players[snap.turn].name}'s turn`;
    barPool.textContent = `Pool: ${snap.poolCount}`;
    barMeld.textContent = snap.players[snap.you].hasMeld ? 'Meld done' : 'Meld needed: 30';
    barClock.textContent = clockText(snap);
    barRoom.textContent = state.room ? `Room: ${state.room}` : '';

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
    if (state.snap?.ended) message.textContent = state.message;
  }

  function tick(state) {
    barClock.textContent = clockText(state.snap);
  }

  return { render, tick };
}
