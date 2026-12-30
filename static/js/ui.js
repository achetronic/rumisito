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
  const $ = (id) => document.getElementById(id);
  const brandName = $('brand-name');
  const poolCount = $('pool-count');
  const meldState = $('meld-state');
  const settings = $('settings');
  const panelTitle = $('panel-title');
  const closeSettings = $('close-settings');
  const TABS = [
    ['room', $('tab-room'), $('panel-room')],
    ['player', $('tab-player'), $('panel-player')],
    ['rules', $('tab-rules'), $('panel-rules')],
  ];
  const roleSeg = $('role-seg');
  const roomInput = $('room');
  const connectButton = $('connect');
  const connDot = $('conn-dot');
  const lobbyStatus = $('lobby-status');
  const playersLabel = $('players-label');
  const players = $('players');
  const offlineButton = $('offline');
  const startButton = $('start');
  const nameInput = $('name');
  const timerInput = $('timer');
  const roster = $('roster');
  const rosterTitle = $('roster-title');
  const rosterContent = $('roster-content');
  const closeRoster = $('close-roster');
  const rosterButton = $('roster-btn');
  const settingsButton = $('settings-btn');
  const turnPill = $('turn-pill');
  const turnText = $('turn-text');
  const turnTimer = $('turn-timer');
  const board = $('board');
  const boardHint = $('board-hint');
  const dock = $('dock');
  const placeBar = $('place-bar');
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
    auto: $('auto'),
    toRack: $('to-rack'),
    draw: $('draw'),
    send: $('send'),
  };

  const ROLE_BUTTONS = [
    ['host', $('role-host')],
    ['peer', $('role-peer')],
  ];
  let role = 'host';
  let tab = 'room';
  let settingsOpen = true;
  let rosterOpen = false;
  let toastTimer = null;

  brandName.textContent = t('app.name');
  panelTitle.textContent = t('panel.title');
  rosterTitle.textContent = t('roster.title');
  roomInput.placeholder = t('room.code');
  connectButton.textContent = t('room.connect');
  offlineButton.textContent = t('room.offline');
  startButton.textContent = t('room.start');
  playersLabel.textContent = t('room.players');
  nameInput.placeholder = t('player.name');
  timerInput.placeholder = t('rules.timer');
  sortRuns.setAttribute('title', t('dock.sortRuns'));
  sortRuns.setAttribute('aria-label', t('dock.sortRuns'));
  sortGroups.setAttribute('title', t('dock.sortGroups'));
  sortGroups.setAttribute('aria-label', t('dock.sortGroups'));
  buttons.newSet.textContent = t('dock.newSet');
  buttons.auto.textContent = t('dock.auto');
  buttons.toRack.textContent = t('dock.toRack');
  buttons.draw.setAttribute('title', t('dock.draw'));
  buttons.draw.setAttribute('aria-label', t('dock.draw'));
  buttons.send.textContent = t('dock.send');
  curtainOk.textContent = t('game.ready');
  summaryAgain.textContent = t('summary.again');
  summaryClose.textContent = t('summary.close');
  boardHint.textContent = t('board.hint');
  settingsButton.setAttribute('title', t('hud.settings'));
  rosterButton.setAttribute('title', t('hud.roster'));
  for (const [name, button] of TABS) button.textContent = t(`tabs.${name}`);
  for (const [name, button] of ROLE_BUTTONS) {
    button.textContent = t(`room.${name}`);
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
    const payload = {
      name: nameInput.value.trim(),
      room: roomInput.value.trim(),
      timer: timerInput.value.trim(),
    };
    if (role === 'host') handlers.onCreate(payload);
    else handlers.onJoin(payload);
  });
  offlineButton.addEventListener('click', () => handlers.onOffline({ name: nameInput.value.trim() }));
  startButton.addEventListener('click', () => handlers.onStart());
  sortRuns.addEventListener('click', () => handlers.onSortRuns());
  sortGroups.addEventListener('click', () => handlers.onSortGroups());
  buttons.newSet.addEventListener('click', () => handlers.onNewSet());
  buttons.auto.addEventListener('click', () => handlers.onAuto());
  buttons.toRack.addEventListener('click', () => handlers.onToRack());
  buttons.draw.addEventListener('click', () => handlers.onDraw());
  buttons.send.addEventListener('click', () => handlers.onSend());
  curtainOk.addEventListener('click', () => handlers.onCurtainOk());
  summaryAgain.addEventListener('click', () => handlers.onAgain());
  summaryClose.addEventListener('click', () => handlers.onCloseSummary());

  function renderRole() {
    for (const [name, button] of ROLE_BUTTONS) button.className = `seg${name === role ? ' active' : ''}`;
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
        name.textContent = player.name;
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

  function renderRoster(state) {
    const snap = state.snap;
    const list = snap?.players ?? [];
    rosterContent.replaceChildren(
      ...list.map((player, index) => {
        const item = document.createElement('div');
        const isTurn = Boolean(snap?.started && !snap.ended && snap.turn === index);
        item.className = `roster-item${isTurn ? ' turn' : ''}`;
        const left = document.createElement('div');
        left.className = 'roster-left';
        const name = document.createElement('span');
        name.className = 'roster-name';
        name.textContent = player.name;
        const score = document.createElement('span');
        score.className = 'roster-score';
        const points = snap?.round?.scores?.[index] ?? 0;
        score.textContent = t('roster.points', { n: points });
        left.appendChild(name);
        left.appendChild(score);
        const meta = document.createElement('span');
        meta.className = 'roster-meta';
        meta.textContent = snap?.started ? t('roster.tiles', { n: player.rackCount }) : '';
        item.appendChild(left);
        item.appendChild(meta);
        return item;
      }),
    );
  }

  function render(state) {
    const snap = state.snap;
    const inGame = Boolean(snap?.started);
    const yourTurn = Boolean(inGame && !snap.ended && snap.turn === snap.you && !state.curtain);

    if (inGame) {
      settingsOpen = false;
    }

    const playerCount = snap?.players?.length ?? 0;
    lobbyStatus.textContent = t(state.statusKey, { room: state.room });
    connDot.className = `status-dot${state.connKind && state.connKind !== 'idle' ? ` ${state.connKind}` : ''}`;
    players.replaceChildren(
      ...(snap?.players ?? []).map((player) => {
        const item = document.createElement('li');
        item.textContent = player.name;
        return item;
      }),
    );
    if (playerCount === 0) {
      const item = document.createElement('li');
      item.textContent = t('room.empty');
      players.appendChild(item);
    }
    startButton.classList.toggle('hidden', !state.isHost);
    startButton.disabled = !(state.isHost && playerCount >= 2 && !snap?.started);
    roomInput.value = state.room;
    timerInput.value = state.timer;
    if (document.activeElement !== nameInput) nameInput.value = state.name;

    renderRole();
    renderTabs();
    renderPanels();
    renderRoster(state);
    renderSummary(state);

    turnPill.classList.toggle('hidden', !inGame || snap.ended);
    if (inGame && !snap.ended) {
      turnText.textContent = yourTurn ? t('turn.mine') : t('turn.other', { name: snap.players[snap.turn].name });
      turnPill.classList.toggle('my-turn', yourTurn);
      turnTimer.textContent = clockText(snap);
      turnTimer.classList.toggle('low', Number.parseInt(clockText(snap), 10) <= 5);
    }

    poolCount.textContent = inGame ? String(snap.poolCount) : '0';
    meldState.textContent = inGame ? (snap.players[snap.you].hasMeld ? t('dock.open') : t('dock.need30')) : '';

    boardHint.classList.toggle('hidden', inGame);
    board.replaceChildren();
    if (inGame) {
      state.working.sets.forEach((set, index) => {
        const box = document.createElement('div');
        const isDraft = set.tiles.every((tile) => !state.originalTableIds.has(tile.id));
        box.className = `set${isDraft ? ' draft' : ''}`;
        box.addEventListener('click', () => handlers.onSet(index));
        for (const tile of set.tiles) box.appendChild(tileElement(tile, state.selection.has(tile.id), handlers.onTile));
        board.appendChild(box);
      });
    } else {
      board.appendChild(boardHint);
    }

    dock.classList.toggle('hidden', !inGame);
    placeBar.classList.toggle('hidden', !inGame);
    rack.replaceChildren(
      ...(inGame ? state.working.rack : []).map((tile) => tileElement(tile, state.selection.has(tile.id), handlers.onTile)),
    );

    sortRuns.classList.toggle('active', state.sort === 'runs');
    sortGroups.classList.toggle('active', state.sort === 'groups');

    const hasSelection = state.selection.size > 0;
    const rackSelected = state.working.rack.some((tile) => state.selection.has(tile.id));
    const locked = !yourTurn;
    buttons.newSet.disabled = locked || !hasSelection;
    buttons.auto.disabled = locked || (state.working.sets.length === 0 && !rackSelected);
    buttons.toRack.disabled = locked || !hasSelection;
    buttons.send.disabled = locked || !rackSelected;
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
