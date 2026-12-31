import { getLang, t } from './i18n.js';
import { slotForPoint, slotForX } from './rack.js';

const COLOR_NAMES = ['black', 'blue', 'orange', 'red'];
const EMOJIS = ['🐶', '🐱', '🦊', '🐼', '🐨', '🦁', '🐸', '🐵', '🐙', '🦄', '🐝', '🦖', '⭐', '🌈', '🍀', '🔥', '🎲', '🎯', '🧩', '♠️', '♥️', '♦️', '♣️', '👾', '🤖', '👻', '😎', '🤓', '🧠', '🦉', '🐢', '🐳'];

function tileElement(tile, selected, onTile) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `tile ${tile.joker ? 'joker' : `c${tile.color}`}${selected ? ' selected' : ''}`;
  const face = document.createElement('span');
  face.className = 'face';
  face.textContent = tile.joker ? '' : String(tile.num);
  el.appendChild(face);
  el.tileId = tile.id;
  el.setAttribute('aria-label', tile.joker ? 'Joker' : `${COLOR_NAMES[tile.color]} ${tile.num}`);
  el.addEventListener('click', (event) => {
    if (el.wasDragged) {
      el.wasDragged = false;
      return;
    }
    event.stopPropagation();
    onTile(tile);
  });
  return el;
}

export function createView(handlers) {
  const $ = (id) => document.getElementById(id);
  const brandName = $('brand-name');
  const settings = $('settings');
  const panelTitle = $('panel-title');
  const closeSettings = $('close-settings');
  const TABS = [
    ['room', $('tab-room'), $('panel-room')],
    ['player', $('tab-player'), $('panel-player')],
    ['rules', $('tab-rules'), $('panel-rules')],
  ];
  const ROLES = [
    ['host', $('role-host')],
    ['peer', $('role-peer')],
  ];
  const LANGS = [
    ['es', $('lang-es')],
    ['en', $('lang-en')],
  ];
  const MODES = [
    ['online', $('mode-online')],
    ['local', $('mode-local')],
  ];
  const RACK_MODES = [
    ['scroll', $('rack-scroll')],
    ['drawer', $('rack-drawer')],
  ];
  const PLAYERS = [
    [2, $('players-2')],
    [3, $('players-3')],
    [4, $('players-4')],
  ];
  const roomInput = $('room');
  const connectButton = $('connect');
  const connDot = $('conn-dot');
  const lobbyStatus = $('lobby-status');
  const onlineBlock = $('online-block');
  const localBlock = $('local-block');
  const localNote = $('local-note');
  const localPlayersLabel = $('local-players-label');
  const readyButton = $('ready-btn');
  const dockActions = $('dock-actions');
  const rackTools = $('rack-tools');
  const avatarButton = $('avatar-btn');
  const nameInput = $('name');
  const playerHint = $('player-hint');
  const emojiPicker = $('emoji-picker');
  const rackLabel = $('rack-label');
  const rackHandle = $('rack-handle');
  const rackDim = $('rack-dim');
  const langLabel = $('lang-label');
  const timerLabel = $('timer-label');
  const timerOn = $('timer-on');
  const turnSeconds = $('turn-seconds');
  const aboutButton = $('about-btn');
  const aboutModal = $('about-modal');
  const aboutTitle = $('about-title');
  const aboutHandle = $('about-handle');
  const roster = $('roster');
  const rosterTitle = $('roster-title');
  const rosterContent = $('roster-content');
  const closeRoster = $('close-roster');
  const rosterButton = $('roster-btn');
  const settingsButton = $('settings-btn');
  const turnPill = $('turn-pill');
  const turnAvatar = $('turn-avatar');
  const turnText = $('turn-text');
  const turnTimer = $('turn-timer');
  const board = $('board');
  const canvas = $('board-canvas');
  const boardHint = $('board-hint');
  const centerButton = $('center-btn');
  const placeBar = $('place-bar');
  const dock = $('dock');
  const rack = $('rack');
  const sortRuns = $('sort-runs');
  const sortGroups = $('sort-groups');
  const curtain = $('curtain');
  const curtainName = $('curtain-name');
  const curtainOk = $('curtain-ok');
  const toast = $('toast');
  const summary = $('summary');
  const summaryTitle = $('summary-title');
  const summaryScores = $('summary-scores');
  const summaryAgain = $('summary-again');
  const summaryClose = $('summary-close');
  const buttons = {
    newSet: $('new-set'),
    toRack: $('to-rack'),
    draw: $('draw'),
    send: $('send'),
    undo: $('undo'),
    cancel: $('cancel'),
  };

  let role = 'host';
  let mode = 'online';
  let tab = 'room';
  let settingsOpen = true;
  let rosterOpen = false;
  let aboutOpen = false;
  let emojiOpen = false;
  let drawerOpen = false;
  let langShown = '';
  let toastTimer = null;
  let lastState = null;

  function applyLabels() {
    brandName.textContent = t('app.name');
    panelTitle.textContent = t('panel.title');
    rosterTitle.textContent = t('roster.title');
    roomInput.placeholder = t('room.code');
    connectButton.textContent = t('room.connect');
    localNote.textContent = t('room.localNote');
    localPlayersLabel.textContent = t('room.localPlayers');
    readyButton.textContent = t('dock.ready');
    for (const [name, button] of MODES) button.textContent = t(`room.mode${name === 'online' ? 'Online' : 'Local'}`);
    nameInput.placeholder = t('player.name');
    playerHint.textContent = t('player.hint');
    langLabel.textContent = t('player.lang');
    rackLabel.textContent = t('player.rack');
    RACK_MODES[0][1].textContent = t('player.rackScroll');
    RACK_MODES[1][1].textContent = t('player.rackDrawer');
    rackHandle.setAttribute('aria-label', t('rack.handle'));
    timerLabel.textContent = t('rules.turnTimer');
    turnSeconds.placeholder = t('rules.turnSeconds');
    aboutButton.textContent = t('about.title');
    aboutTitle.textContent = t('about.title');
    aboutHandle.textContent = t('about.handle');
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
    curtainOk.textContent = t('game.ready');
    summaryAgain.textContent = t('summary.again');
    summaryClose.textContent = t('summary.close');
    boardHint.textContent = t('board.hint');
    settingsButton.setAttribute('title', t('hud.settings'));
    centerButton.setAttribute('title', t('hud.center'));
    centerButton.setAttribute('aria-label', t('hud.center'));
    rosterButton.setAttribute('title', t('hud.roster'));
    avatarButton.setAttribute('aria-label', t('player.avatarTitle'));
    for (const [name, button] of TABS) button.textContent = t(`tabs.${name}`);
    for (const [name, button] of ROLES) button.textContent = t(`room.${name}`);
    aboutModal.setAttribute('aria-label', t('common.close'));
  }

  for (const [name, button] of ROLES) {
    button.addEventListener('click', () => {
      role = name;
      renderRole();
    });
  }
  for (const [name, button] of TABS) {
    button.addEventListener('click', () => {
      tab = name;
      renderTabs();
    });
  }
  for (const [name, button] of LANGS) {
    button.addEventListener('click', () => {
      handlers.onLanguage(name);
      langShown = '';
    });
  }
  settingsButton.addEventListener('click', () => {
    settingsOpen = !settingsOpen;
    rosterOpen = false;
    renderPanels();
  });
  closeSettings.addEventListener('click', () => {
    settingsOpen = false;
    renderPanels();
  });
  rosterButton.addEventListener('click', () => {
    rosterOpen = !rosterOpen;
    settingsOpen = false;
    renderPanels();
  });
  closeRoster.addEventListener('click', () => {
    rosterOpen = false;
    renderPanels();
  });
  connectButton.addEventListener('click', () => {
    const payload = { name: nameInput.value.trim(), room: roomInput.value.trim() };
    if (role === 'host') handlers.onCreate(payload);
    else handlers.onJoin(payload);
  });
  nameInput.addEventListener('change', () => handlers.onName(nameInput.value.trim()));
  avatarButton.addEventListener('click', () => {
    emojiOpen = !emojiOpen;
    emojiPicker.classList.toggle('hidden', !emojiOpen);
  });
  for (const emoji of EMOJIS) {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'emoji-option';
    option.textContent = emoji;
    option.addEventListener('click', () => {
      emojiOpen = false;
      emojiPicker.classList.add('hidden');
      handlers.onAvatar(emoji);
    });
    emojiPicker.appendChild(option);
  }
  timerOn.addEventListener('change', () => handlers.onTimerToggle(timerOn.checked));
  turnSeconds.addEventListener('change', () => handlers.onTimerSeconds(turnSeconds.value.trim()));
  for (const [name, button] of MODES) {
    button.addEventListener('click', () => {
      mode = name;
      handlers.onMode(name);
    });
  }
  for (const [count, button] of PLAYERS) {
    button.addEventListener('click', () => handlers.onLocalPlayers(count));
  }
  readyButton.addEventListener('click', () => handlers.onReady());
  for (const [name, button] of RACK_MODES) {
    button.addEventListener('click', () => handlers.onRackMode(name));
  }
  rackHandle.addEventListener('click', () => {
    drawerOpen = !drawerOpen;
    if (lastState) render(lastState);
  });
  rackDim.addEventListener('click', () => {
    drawerOpen = false;
    if (lastState) render(lastState);
  });
  centerButton.addEventListener('click', () => {
    view.scale = 1;
    view.x = 0;
    view.y = 0;
    applyView();
  });
  attachBoardGestures();
  aboutButton.addEventListener('click', () => {
    aboutOpen = true;
    settingsOpen = false;
    aboutModal.classList.remove('hidden');
    renderPanels();
  });
  aboutModal.addEventListener('click', (event) => {
    if (event.target !== aboutModal) return;
    aboutOpen = false;
    aboutModal.classList.add('hidden');
    renderPanels();
  });
  sortRuns.addEventListener('click', () => handlers.onSortRuns());
  sortGroups.addEventListener('click', () => handlers.onSortGroups());
  buttons.newSet.addEventListener('click', () => handlers.onNewSet());
  buttons.toRack.addEventListener('click', () => handlers.onToRack());
  buttons.undo.addEventListener('click', () => handlers.onUndo());
  buttons.cancel.addEventListener('click', () => handlers.onCancel());
  buttons.draw.addEventListener('click', () => handlers.onDraw());
  buttons.send.addEventListener('click', () => handlers.onSend());
  curtainOk.addEventListener('click', () => handlers.onCurtainOk());
  summaryAgain.addEventListener('click', () => handlers.onAgain());
  summaryClose.addEventListener('click', () => handlers.onCloseSummary());

  function renderRole() {
    for (const [name, button] of ROLES) button.className = `seg${name === role ? ' active' : ''}`;
  }

  function renderTabs() {
    for (const [name, button, panel] of TABS) {
      button.className = `tab${name === tab ? ' active' : ''}`;
      panel.classList.toggle('hidden', name !== tab);
    }
  }

  function renderPanels() {
    settings.classList.toggle('hidden', !settingsOpen);
    roster.classList.toggle('hidden', !rosterOpen);
  }

  function clockText(snap) {
    if (!snap?.started || snap.ended || snap.turnTimerSeconds <= 0) return '';
    const left = Math.max(0, Math.ceil((snap.turnEndsAt - Date.now()) / 1000));
    return `${left}s`;
  }

  function renderSummary(state) {
    const snap = state.snap;
    const show = Boolean(snap?.ended && state.showSummary);
    summary.classList.toggle('hidden', !show);
    if (!show) return;
    const game = snap.lastGame;
    summaryTitle.textContent = t('summary.title', { name: snap.players[game.winner].name });
    summaryScores.replaceChildren(
      ...snap.players.map((player, index) => {
        const row = document.createElement('div');
        row.className = `sum-row${index === game.winner ? ' winner' : ''}`;
        const name = document.createElement('span');
        name.className = 'sum-name';
        name.textContent = `${player.avatar || '👤'} ${player.name}`;
        const score = document.createElement('span');
        score.textContent = String(game.scores[index]);
        row.appendChild(name);
        row.appendChild(score);
        return row;
      }),
    );
    summaryAgain.classList.toggle('hidden', !state.isHost);
    summaryClose.classList.toggle('hidden', state.isHost);
  }

  function rosterItem(player, index, snap) {
    const item = document.createElement('div');
    const isTurn = Boolean(snap?.started && !snap.ended && snap.turn === index);
    item.className = `roster-item${isTurn ? ' turn' : ''}`;
    const avatar = document.createElement('span');
    avatar.className = 'avatar avatar-sm';
    avatar.textContent = player.avatar || '👤';
    const left = document.createElement('div');
    left.className = 'roster-left';
    const name = document.createElement('span');
    name.className = 'roster-name';
    name.textContent = player.name;
    const score = document.createElement('span');
    score.className = 'roster-score';
    score.textContent = t('roster.pts', { n: snap?.round?.scores?.[index] ?? 0 });
    left.appendChild(name);
    left.appendChild(score);
    const meta = document.createElement('span');
    meta.className = 'roster-meta';
    meta.textContent = snap?.started
      ? `${t('roster.tiles', { n: player.rackCount })} · ${player.hasMeld ? t('dock.open') : t('dock.need30')}`
      : '';
    item.appendChild(avatar);
    item.appendChild(left);
    item.appendChild(meta);
    return item;
  }

  function renderRoster(state) {
    const snap = state.snap;
    const players = snap?.players ?? [];
    const order = players
      .map((_, index) => index)
      .sort((a, b) => (snap.round.scores[b] ?? 0) - (snap.round.scores[a] ?? 0) || a - b);
    const nodes = order.map((index) => rosterItem(players[index], index, snap));
    const history = snap?.round?.history ?? [];
    if (history.length > 0) {
      const section = document.createElement('div');
      section.className = 'roster-section';
      const summary = document.createElement('div');
      summary.className = 'roster-summary';
      const label = document.createElement('span');
      label.textContent = t('roster.byRounds');
      summary.appendChild(label);
      section.appendChild(summary);
      history.forEach((entry, index) => {
        const row = document.createElement('div');
        row.className = 'round-row';
        const round = document.createElement('span');
        round.className = 'round-label';
        round.textContent = t('roster.round', { n: index + 1 });
        const scores = document.createElement('span');
        scores.className = 'round-scores';
        players.forEach((player, playerIndex) => {
          const cell = document.createElement('span');
          cell.className = 'round-score';
          cell.textContent = `${player.avatar || '👤'} ${entry.scores[playerIndex]}`;
          scores.appendChild(cell);
        });
        row.appendChild(round);
        row.appendChild(scores);
        section.appendChild(row);
      });
      nodes.push(section);
    }
    rosterContent.replaceChildren(...nodes);
  }

  function setElements() {
    return Array.from(canvas.children).filter((child) => child.className && child.className.includes('set'));
  }

  function readLayout() {
    const byId = new Map();
    for (const set of lastState.working.sets) for (const tile of set.tiles) byId.set(tile.id, tile);
    for (const tile of lastState.working.rack) byId.set(tile.id, tile);
    const resolve = (node) => (node.tileId !== undefined ? byId.get(node.tileId) ?? null : null);
    const rackTiles = Array.from(rack.children).map(resolve).filter(Boolean);
    const sets = setElements()
      .map((box) => Array.from(box.children).map(resolve).filter(Boolean))
      .filter((list) => list.length > 0);
    return { rack: rackTiles, sets };
  }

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

  function attachBoardGestures() {
    if (typeof board.addEventListener !== 'function' || typeof window === 'undefined') return;
    board.addEventListener('wheel', (event) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.0015);
      zoomAt(event.clientX, event.clientY, factor);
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

  function attachSetDrag(box) {
    if (typeof box.getBoundingClientRect !== 'function' || typeof window === 'undefined') return;
    box.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      const snap = lastState?.snap;
      if (!snap?.started || snap.ended || snap.turn !== snap.you || lastState.curtain) return;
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
        const others = setElements().filter((el) => el !== box);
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
        ghost.remove?.();
        box.classList.remove('dragging');
        if (!dragged) return;
        const layout = readLayout();
        const sameOrder = layout.sets.length === lastState.working.sets.length
          && layout.sets.every((list, i) => list.every((tile, j) => tile.id === lastState.working.sets[i].tiles[j].id));
        if (!sameOrder) handlers.onLayout(layout);
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('blur', finish);
    });
  }

  function attachTileDrag(node) {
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

      const inRect = (box, x, y, pad) => x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad;

      const findContainer = (x, y) => {
        for (const el of [...setElements(), rack]) {
          if (inRect(el.getBoundingClientRect(), x, y, 10)) return el;
        }
        const table = board.getBoundingClientRect();
        if (inRect(table, x, y, 0)) {
          if (!dropSet || !canvas.contains(dropSet)) {
            dropSet = document.createElement('div');
            dropSet.className = 'set drop-set';
            canvas.appendChild(dropSet);
          }
          return dropSet;
        }
        return null;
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
        ghost.remove?.();
        node.classList.remove('dragging');
        if (dropSet && Array.from(dropSet.children).length === 0) dropSet.remove();
        if (!dragged) return;
        const layout = readLayout();
        const sameRack = layout.rack.length === lastState.working.rack.length
          && layout.rack.every((tile, i) => tile.id === lastState.working.rack[i].id);
        const sameSets = layout.sets.length === lastState.working.sets.length
          && layout.sets.every((list, i) => list.length === lastState.working.sets[i].tiles.length
            && list.every((tile, j) => tile.id === lastState.working.sets[i].tiles[j].id));
        if (!sameRack || !sameSets) handlers.onLayout(layout);
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('blur', finish);
    });
  }

  function render(state) {
    lastState = state;
    if (langShown !== getLang()) {
      langShown = getLang();
      applyLabels();
    }
    const snap = state.snap;
    const inGame = Boolean(snap?.started);
    const yourTurn = Boolean(inGame && !snap.ended && snap.turn === snap.you && !state.curtain);
    if (!inGame) drawerOpen = false;
    const drawerVisible = Boolean(inGame && state.rackMode === 'drawer' && drawerOpen);

    if (inGame) settingsOpen = false;

    for (const [name, button] of LANGS) button.className = `seg${name === state.lang ? ' active' : ''}`;
    for (const [name, button] of RACK_MODES) button.className = `seg${name === state.rackMode ? ' active' : ''}`;
    lobbyStatus.textContent = t(state.statusKey, { room: state.room });
    connDot.className = `status-dot${state.connKind && state.connKind !== 'idle' ? ` ${state.connKind}` : ''}`;
    for (const [name, button] of MODES) button.className = `seg${name === state.mode ? ' active' : ''}`;
    onlineBlock.classList.toggle('hidden', state.mode === 'local');
    localBlock.classList.toggle('hidden', state.mode !== 'local');
    for (const [count, button] of PLAYERS) button.className = `seg${count === state.localPlayers ? ' active' : ''}`;
    roomInput.value = state.room;
    if (document.activeElement !== nameInput) nameInput.value = state.name;
    avatarButton.textContent = state.avatar || '👶';
    timerOn.checked = state.rules.timerOn;
    turnSeconds.classList.toggle('hidden', !state.rules.timerOn);
    if (document.activeElement !== turnSeconds) turnSeconds.value = state.rules.timerSeconds;

    emojiPicker.classList.toggle('hidden', !emojiOpen);
    aboutModal.classList.toggle('hidden', !aboutOpen);
    renderRole();
    renderTabs();
    renderPanels();
    renderRoster(state);
    renderSummary(state);

    turnPill.classList.toggle('hidden', !inGame || snap.ended);
    if (inGame && !snap.ended) {
      const onTurn = snap.players[snap.turn];
      turnAvatar.textContent = onTurn.avatar || '👤';
      turnText.textContent = yourTurn ? t('turn.mine') : t('turn.other', { name: onTurn.name });
      turnPill.classList.toggle('my-turn', yourTurn);
      turnTimer.textContent = clockText(snap);
      turnTimer.classList.toggle('low', Number.parseInt(clockText(snap), 10) <= 5);
    }

    boardHint.classList.toggle('hidden', inGame);
    canvas.replaceChildren();
    if (inGame) {
      state.working.sets.forEach((set, index) => {
        const box = document.createElement('div');
        const isDraft = set.tiles.every((tile) => !state.originalTableIds.has(tile.id));
        box.className = `set${isDraft ? ' draft' : ''}`;
        box.addEventListener('click', () => handlers.onSet(index));
        attachSetDrag(box);
        for (const tile of set.tiles) {
          const node = tileElement(tile, state.selection.has(tile.id), handlers.onTile);
          attachTileDrag(node);
          box.appendChild(node);
        }
        canvas.appendChild(box);
      });
    } else {
      canvas.appendChild(boardHint);
    }

    placeBar.classList.toggle('hidden', !inGame);

    const lobbyPlayers = snap?.players?.length ?? 0;
    const waiting = Boolean(snap) && !snap.started && (state.local ? lobbyPlayers >= 1 : lobbyPlayers >= 2);
    readyButton.classList.toggle('hidden', !waiting);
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
    $('pool-count').textContent = inGame ? String(snap.poolCount) : '0';
    const rackTiles = (inGame ? state.working.rack : []).map((tile) =>
      tileElement(tile, state.selection.has(tile.id), handlers.onTile),
    );
    rackTiles.forEach((node) => attachTileDrag(node));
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

    curtain.hidden = !state.curtain;
    curtainName.textContent = state.curtain;

    if (state.message) {
      toast.textContent = state.message;
      toast.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.add('hidden'), 4000);
    } else {
      toast.classList.add('hidden');
    }
  }

  function tick(state) {
    const snap = state.snap;
    if (!snap?.started || snap.ended) return;
    const text = clockText(snap);
    turnTimer.textContent = text;
    turnTimer.classList.toggle('low', Number.parseInt(text, 10) <= 5);
  }

  return { render, tick };
}
