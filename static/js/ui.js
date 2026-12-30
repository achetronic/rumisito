const COLOR_NAMES = ['black', 'blue', 'orange', 'red'];

function tileElement(tile, selected, onTile) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `tile ${tile.joker ? 'joker' : `c${tile.color}`}${selected ? ' selected' : ''}`;
  el.textContent = tile.joker ? '★' : String(tile.num);
  el.setAttribute('aria-label', tile.joker ? 'Joker' : `${COLOR_NAMES[tile.color]} ${tile.num}`);
  el.addEventListener('click', (event) => {
    event.stopPropagation();
    onTile(tile);
  });
  return el;
}

export function createView(handlers) {
  const barTurn = document.getElementById('turn');
  const barPool = document.getElementById('pool');
  const barMeld = document.getElementById('meld');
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
  };

  buttons.newSet.addEventListener('click', () => handlers.onNewSet());
  buttons.toRack.addEventListener('click', () => handlers.onToRack());
  buttons.draw.addEventListener('click', () => handlers.onDraw());
  buttons.send.addEventListener('click', () => handlers.onSend());
  document.getElementById('curtain-ok').addEventListener('click', () => handlers.onCurtainOk());

  function render(state) {
    const { engine, working, selection } = state;
    const player = engine.currentPlayer();

    barTurn.textContent = state.ended ? `Winner: ${engine.players[state.ended.winner].name}` : `${player.name}'s turn`;
    barPool.textContent = `Pool: ${engine.pool.length}`;
    barMeld.textContent = player.hasMeld ? 'Meld done' : 'Meld needed: 30';

    board.replaceChildren();
    working.sets.forEach((set, index) => {
      const box = document.createElement('div');
      const isDraft = set.tiles.every((tile) => !state.originalTableIds.has(tile.id));
      box.className = `set${isDraft ? ' draft' : ''}`;
      box.addEventListener('click', () => handlers.onSet(index, set));
      for (const tile of set.tiles) box.appendChild(tileElement(tile, selection.has(tile.id), handlers.onTile));
      board.appendChild(box);
    });

    rack.replaceChildren(...working.rack.map((tile) => tileElement(tile, selection.has(tile.id), handlers.onTile)));

    const hasSelection = selection.size > 0;
    const locked = Boolean(state.ended) || state.curtain;
    for (const button of Object.values(buttons)) button.disabled = locked;
    const rackSelected = working.rack.some((tile) => selection.has(tile.id));
    buttons.newSet.disabled = locked || !hasSelection;
    buttons.toRack.disabled = locked || !hasSelection;
    buttons.send.disabled = locked || !rackSelected;

    message.textContent = state.message;
    curtain.hidden = !state.curtain;
    curtainName.textContent = state.curtain;
  }

  return { render };
}
