import { $ } from '../dom.js';
import { t } from '../i18n.js';
import { tileElement } from './tiles.js';

export function createDock({ handlers, attachTile, rerender }) {
  const dock = $('dock');
  const placeBar = $('place-bar');
  const readyButton = $('ready-btn');
  const dockActions = $('dock-actions');
  const rackTools = $('rack-tools');
  const rack = $('rack');
  const poolCount = $('pool-count');
  const sortRuns = $('sort-runs');
  const sortGroups = $('sort-groups');
  const rackHandle = $('rack-handle');
  const rackDim = $('rack-dim');
  const buttons = {
    newSet: $('new-set'),
    toRack: $('to-rack'),
    draw: $('draw'),
    send: $('send'),
    undo: $('undo'),
    cancel: $('cancel'),
  };
  let drawerOpen = false;
  let drawerWasVisible = false;

  readyButton.addEventListener('click', () => handlers.onReady());
  sortRuns.addEventListener('click', () => handlers.onSortRuns());
  sortGroups.addEventListener('click', () => handlers.onSortGroups());
  buttons.newSet.addEventListener('click', () => handlers.onNewSet());
  buttons.toRack.addEventListener('click', () => handlers.onToRack());
  buttons.undo.addEventListener('click', () => handlers.onUndo());
  buttons.cancel.addEventListener('click', () => handlers.onCancel());
  buttons.draw.addEventListener('click', () => handlers.onDraw());
  buttons.send.addEventListener('click', () => handlers.onSend());
  rackHandle.addEventListener('click', () => {
    drawerOpen = !drawerOpen;
    rerender();
  });
  rackDim.addEventListener('click', () => {
    drawerOpen = false;
    rerender();
  });

  function labels() {
    readyButton.textContent = t('dock.ready');
    buttons.newSet.textContent = t('dock.newSet');
    buttons.toRack.textContent = t('dock.toRack');
    buttons.undo.setAttribute('title', t('dock.undo'));
    buttons.undo.setAttribute('aria-label', t('dock.undo'));
    buttons.cancel.setAttribute('title', t('dock.cancel'));
    buttons.cancel.setAttribute('aria-label', t('dock.cancel'));
    buttons.send.setAttribute('title', t('dock.send'));
    buttons.send.setAttribute('aria-label', t('dock.send'));
    buttons.draw.setAttribute('title', t('dock.draw'));
    buttons.draw.setAttribute('aria-label', t('dock.draw'));
    rackHandle.setAttribute('aria-label', t('rack.handle'));
  }

  function render(state) {
    const snap = state.snap;
    const inGame = Boolean(snap?.started);
    const yourTurn = Boolean(inGame && !snap.ended && snap.turn === snap.you && !state.curtain);
    if (!inGame) drawerOpen = false;
    const drawerVisible = Boolean(inGame && state.rackMode === 'drawer' && drawerOpen);

    placeBar.classList.toggle('hidden', !inGame);

    const lobbyPlayers = snap?.players?.length ?? 0;
    const waiting = Boolean(snap) && !snap.started && (state.local ? lobbyPlayers >= 1 : lobbyPlayers >= 2);
    readyButton.classList.toggle('hidden', !waiting);
    if (drawerVisible && !drawerWasVisible && typeof dock.getBoundingClientRect === 'function') {
      dock.style.width = `${Math.round(dock.getBoundingClientRect().width)}px`;
    } else if (!drawerVisible && drawerWasVisible) {
      dock.style.width = '';
    }
    drawerWasVisible = drawerVisible;
    dock.classList.toggle('open', drawerVisible);
    dock.classList.toggle('drawer-mode', inGame && state.rackMode === 'drawer');
    rackDim.classList.toggle('hidden', !drawerVisible);
    rackHandle.classList.toggle('hidden', !(inGame && state.rackMode === 'drawer'));
    rackHandle.classList.toggle('open', drawerVisible);
    dock.classList.toggle('hidden', !inGame && !waiting);
    dockActions.classList.toggle('hidden', waiting || !inGame);
    rackTools.classList.toggle('hidden', waiting || !inGame);
    rack.classList.toggle('hidden', waiting || !inGame);
    buttons.send.classList.toggle('hidden', waiting || !inGame);
    if (waiting) {
      const readyCount = snap.readies.filter(Boolean).length;
      const mine = Boolean(snap.readies[snap.you]);
      readyButton.textContent = state.local && lobbyPlayers > 1
        ? t('dock.readyCount', { n: readyCount, total: lobbyPlayers })
        : t('dock.ready');
      readyButton.disabled = state.local ? readyCount >= lobbyPlayers : mine;
    }
    poolCount.textContent = inGame ? String(snap.poolCount) : '0';
    const rackTiles = (inGame ? state.working.rack : []).map((tile) =>
      tileElement(tile, state.selection.has(tile.id), handlers.onTile),
    );
    rackTiles.forEach((node) => attachTile(node));
    rack.replaceChildren(...rackTiles);
    sortRuns.className = `icon-btn${state.sort === 'runs' ? ' active' : ''}`;
    sortGroups.className = `icon-btn${state.sort === 'groups' ? ' active' : ''}`;

    const hasSelection = state.selection.size > 0;
    const rackSelected = state.working.rack.some((tile) => state.selection.has(tile.id));
    const usesRackTile = state.working.sets.some((set) =>
      set.tiles.some((tile) => !state.originalTableIds.has(tile.id)),
    );
    const locked = !yourTurn;
    buttons.newSet.disabled = locked || !hasSelection;
    buttons.undo.disabled = locked || state.history.length === 0;
    buttons.cancel.disabled = locked || state.history.length === 0;
    buttons.toRack.disabled = locked || !hasSelection;
    buttons.send.disabled = locked || !usesRackTile;
    buttons.draw.disabled = locked;
    void rackSelected;
  }

  return { render, labels };
}
