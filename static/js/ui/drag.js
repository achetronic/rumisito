import { $ } from '../dom.js';
import { slotForPoint, slotForX } from '../rack.js';

export function createDrag({ board, handlers, getState }) {
  const rack = $('rack');
  const boardEl = board.boardElement;
  const canvas = board.canvas;

  const canEdit = () => {
    const state = getState();
    const snap = state?.snap;
    return Boolean(snap?.started && !snap.ended && snap.turn === snap.you && !state.curtain);
  };

  function inRect(box, x, y, pad) {
    return x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad;
  }

  function finishDrag(ghost, node) {
    ghost.remove?.();
    node.classList.remove('dragging');
  }

  function applyLayoutIfChanged(state) {
    const layout = board.readLayout(rack, state);
    const sameRack = layout.rack.length === state.working.rack.length
      && layout.rack.every((tile, i) => tile.id === state.working.rack[i].id);
    const sameSets = layout.sets.length === state.working.sets.length
      && layout.sets.every((list, i) => list.length === state.working.sets[i].tiles.length
        && list.every((tile, j) => tile.id === state.working.sets[i].tiles[j].id));
    if (!sameRack || !sameSets) handlers.onLayout(layout);
  }

  function attachTile(node) {
    if (typeof node.getBoundingClientRect !== 'function' || typeof window === 'undefined') return;
    node.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      event.stopPropagation();
      const rect = node.getBoundingClientRect();
      const offsetX = event.clientX - rect.left;
      const offsetY = event.clientY - rect.top;
      const startX = event.clientX;
      const startY = event.clientY;
      let dragged = false;
      let frame = null;
      let pendingX = 0;
      let pendingY = 0;
      let dropSet = null;

      const ghost = node.cloneNode(true);
      ghost.classList.add('drag-ghost');
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;

      const place = () => {
        ghost.style.left = `${pendingX - offsetX}px`;
        ghost.style.top = `${pendingY - offsetY}px`;
      };

      const findContainer = (x, y) => {
        for (const el of [...board.setElements(), rack]) {
          if (inRect(el.getBoundingClientRect(), x, y, 10)) return el;
        }
        if (!inRect(boardEl.getBoundingClientRect(), x, y, 0)) return null;
        if (!dropSet || !canvas.contains(dropSet)) dropSet = board.ensureDropSet();
        return dropSet;
      };

      const sync = () => {
        frame = null;
        place();
        const container = findContainer(pendingX, pendingY);
        if (!container) return;
        const others = Array.from(container.children).filter((child) => child !== node && child.className.includes('tile'));
        const slot = container === rack
          ? slotForPoint(others.map((child) => {
            const box = child.getBoundingClientRect();
            return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
          }), pendingX, pendingY)
          : slotForX(others.map((child) => {
            const box = child.getBoundingClientRect();
            return box.left + box.width / 2;
          }), pendingX);
        const reference = others[slot] ?? null;
        if (node.parentElement !== container || node.nextSibling !== reference) container.insertBefore(node, reference);
      };

      const onMove = (moveEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!dragged && Math.hypot(dx, dy) < 6) return;
        if (!dragged) {
          dragged = true;
          node.wasDragged = true;
          node.classList.add('dragging');
          document.body.appendChild(ghost);
        }
        pendingX = moveEvent.clientX;
        pendingY = moveEvent.clientY;
        place();
        if (frame === null) frame = requestAnimationFrame(sync);
      };

      const finish = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        window.removeEventListener('blur', finish);
        if (frame !== null) {
          cancelAnimationFrame(frame);
          frame = null;
          sync();
        }
        finishDrag(ghost, node);
        if (dropSet && Array.from(dropSet.children).length === 0) dropSet.remove();
        if (dragged) applyLayoutIfChanged(getState());
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('blur', finish);
    });
  }

  function attachSet(box) {
    if (typeof box.getBoundingClientRect !== 'function' || typeof window === 'undefined') return;
    box.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      if (!canEdit()) return;
      const rect = box.getBoundingClientRect();
      const offsetX = event.clientX - rect.left;
      const offsetY = event.clientY - rect.top;
      const startX = event.clientX;
      const startY = event.clientY;
      let dragged = false;
      let frame = null;
      let pendingX = 0;
      let pendingY = 0;

      const ghost = box.cloneNode(true);
      ghost.classList.add('drag-ghost');
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;

      const place = () => {
        ghost.style.left = `${pendingX - offsetX}px`;
        ghost.style.top = `${pendingY - offsetY}px`;
      };

      const sync = () => {
        frame = null;
        place();
        const others = board.setElements().filter((el) => el !== box);
        let slot = others.length;
        let best = Infinity;
        others.forEach((el, i) => {
          const r = el.getBoundingClientRect();
          const dx = pendingX - (r.left + r.width / 2);
          const dy = pendingY - (r.top + r.height / 2);
          const distance = dx * dx + dy * dy;
          if (distance < best) {
            best = distance;
            slot = i;
          }
        });
        const reference = others[slot] ?? null;
        if (box.nextSibling !== reference) canvas.insertBefore(box, reference);
      };

      const onMove = (moveEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!dragged && Math.hypot(dx, dy) < 6) return;
        if (!dragged) {
          dragged = true;
          box.wasDragged = true;
          box.classList.add('dragging');
          document.body.appendChild(ghost);
        }
        pendingX = moveEvent.clientX;
        pendingY = moveEvent.clientY;
        place();
        if (frame === null) frame = requestAnimationFrame(sync);
      };

      const finish = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        window.removeEventListener('blur', finish);
        if (frame !== null) {
          cancelAnimationFrame(frame);
          frame = null;
          sync();
        }
        finishDrag(ghost, box);
        if (!dragged) return;
        const state = getState();
        const layout = board.readLayout(rack, state);
        const sameOrder = layout.sets.length === state.working.sets.length
          && layout.sets.every((list, i) => list.every((tile, j) => tile.id === state.working.sets[i].tiles[j].id));
        if (!sameOrder) handlers.onLayout(layout);
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('blur', finish);
    });
  }

  return { attachTile, attachSet };
}
