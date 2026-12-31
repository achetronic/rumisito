import { $ } from '../dom.js';
import { tileElement } from './tiles.js';

export function createBoard() {
  const board = $('board');
  const canvas = $('board-canvas');
  const centerButton = $('center-btn');

  const view = { scale: 1, x: 0, y: 0 };
  const pointers = new Map();
  let pinch = null;
  let panning = null;

  function applyView() {
    canvas.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  }

  function zoomAt(clientX, clientY, factor) {
    const rect = board.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const next = Math.min(2.5, Math.max(0.5, view.scale * factor));
    const k = next / view.scale;
    view.x = px - (px - view.x) * k;
    view.y = py - (py - view.y) * k;
    view.scale = next;
    applyView();
  }

  function attachGestures() {
    if (typeof board.addEventListener !== 'function' || typeof window === 'undefined') return;
    board.addEventListener('wheel', (event) => {
      event.preventDefault();
      zoomAt(event.clientX, event.clientY, Math.exp(-event.deltaY * 0.0015));
    }, { passive: false });

    board.addEventListener('pointerdown', (event) => {
      const onTile = event.target?.closest?.('.tile, .set');
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2 };
        panning = null;
        board.classList.remove('panning');
        return;
      }
      if (onTile) return;
      panning = { id: event.pointerId, x: event.clientX, y: event.clientY };
      board.classList.add('panning');
    });

    window.addEventListener('pointermove', (event) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        if (pinch.distance > 0) zoomAt(midX, midY, distance / pinch.distance);
        view.x += midX - pinch.midX;
        view.y += midY - pinch.midY;
        applyView();
        pinch = { distance, midX, midY };
        return;
      }
      if (panning && panning.id === event.pointerId) {
        view.x += event.clientX - panning.x;
        view.y += event.clientY - panning.y;
        panning.x = event.clientX;
        panning.y = event.clientY;
        applyView();
      }
    }, { passive: true });

    const release = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
      if (panning && panning.id === event.pointerId) {
        panning = null;
        board.classList.remove('panning');
      }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  }

  centerButton.addEventListener('click', () => {
    view.scale = 1;
    view.x = 0;
    view.y = 0;
    applyView();
  });
  attachGestures();

  function setElements() {
    return Array.from(canvas.children).filter((child) => child.className && child.className.includes('set'));
  }

  function readLayout(rackEl, state) {
    const byId = new Map();
    for (const set of state.working.sets) for (const tile of set.tiles) byId.set(tile.id, tile);
    for (const tile of state.working.rack) byId.set(tile.id, tile);
    const resolve = (node) => (node.tileId !== undefined ? byId.get(node.tileId) ?? null : null);
    const rack = Array.from(rackEl.children).map(resolve).filter(Boolean);
    const sets = setElements()
      .map((box) => Array.from(box.children).map(resolve).filter(Boolean))
      .filter((list) => list.length > 0);
    return { rack, sets };
  }

  function ensureDropSet() {
    let dropSet = canvas.children && Array.from(canvas.children).find((child) => child.className.includes('drop-set'));
    if (dropSet) return dropSet;
    dropSet = document.createElement('div');
    dropSet.className = 'set drop-set';
    canvas.appendChild(dropSet);
    return dropSet;
  }

  function render(state, attach) {
    canvas.replaceChildren();
    if (!state.snap?.started) return;
    state.working.sets.forEach((set, index) => {
      const box = document.createElement('div');
      const isDraft = set.tiles.every((tile) => !state.originalTableIds.has(tile.id));
      box.className = `set${isDraft ? ' draft' : ''}`;
      box.addEventListener('click', () => attach.onSet(index));
      attach.set(box);
      for (const tile of set.tiles) {
        const node = tileElement(tile, state.selection.has(tile.id), attach.onTile);
        attach.tile(node);
        box.appendChild(node);
      }
      canvas.appendChild(box);
    });
  }

  return { boardElement: board, canvas, setElements, readLayout, ensureDropSet, render };
}
