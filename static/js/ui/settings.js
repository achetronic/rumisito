import { $ } from '../dom.js';
import { t } from '../i18n.js';
import { DEFAULT_AVATAR } from '../profile.js';

const EMOJIS = ['🐶', '🐱', '🦊', '🐼', '🐨', '🦁', '🐸', '🐵', '🐙', '🦄', '🐝', '🦖', '⭐', '🌈', '🍀', '🔥', '🎲', '🎯', '🧩', '♠️', '♥️', '♦️', '♣️', '👾', '🤖', '👻', '😎', '🤓', '🧠', '🦉', '🐢', '🐳'];

export function createSettings({ handlers, openAbout }) {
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
  const avatarButton = $('avatar-btn');
  const nameInput = $('name');
  const playerHint = $('player-hint');
  const emojiPicker = $('emoji-picker');
  const rackLabel = $('rack-label');
  const langLabel = $('lang-label');
  const timerLabel = $('timer-label');
  const timerOn = $('timer-on');
  const turnSeconds = $('turn-seconds');
  const aboutButton = $('about-btn');

  let role = 'host';
  let tab = 'room';
  let open = true;
  let emojiOpen = false;
  let mounted = false;

  function renderRole() {
    for (const [name, button] of ROLES) button.className = `seg${name === role ? ' active' : ''}`;
  }

  function renderTabs() {
    for (const [name, button, panel] of TABS) {
      button.className = `tab${name === tab ? ' active' : ''}`;
      panel.classList.toggle('hidden', name !== tab);
    }
  }

  function mount() {
    if (mounted) return;
    mounted = true;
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
      button.addEventListener('click', () => handlers.onLanguage(name));
    }
    for (const [name, button] of MODES) {
      button.addEventListener('click', () => handlers.onMode(name));
    }
    for (const [count, button] of PLAYERS) {
      button.addEventListener('click', () => handlers.onLocalPlayers(count));
    }
    for (const [name, button] of RACK_MODES) {
      button.addEventListener('click', () => handlers.onRackMode(name));
    }
    closeSettings.addEventListener('click', () => {
      open = false;
      applyOpen();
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
    aboutButton.addEventListener('click', () => {
      open = false;
      applyOpen();
      openAbout();
    });
  }

  function applyOpen() {
    settings.classList.toggle('hidden', !open);
  }

  function labels() {
    panelTitle.textContent = t('panel.title');
    roomInput.placeholder = t('room.code');
    connectButton.textContent = t('room.connect');
    localNote.textContent = t('room.localNote');
    localPlayersLabel.textContent = t('room.localPlayers');
    nameInput.placeholder = t('player.name');
    playerHint.textContent = t('player.hint');
    langLabel.textContent = t('player.lang');
    rackLabel.textContent = t('player.rack');
    RACK_MODES[0][1].textContent = t('player.rackScroll');
    RACK_MODES[1][1].textContent = t('player.rackDrawer');
    timerLabel.textContent = t('rules.turnTimer');
    turnSeconds.placeholder = t('rules.turnSeconds');
    aboutButton.textContent = t('about.title');
    avatarButton.setAttribute('aria-label', t('player.avatarTitle'));
    for (const [name, button] of TABS) button.textContent = t(`tabs.${name}`);
    for (const [name, button] of ROLES) button.textContent = t(`room.${name}`);
    for (const [name, button] of MODES) button.textContent = t(`room.mode${name === 'online' ? 'Online' : 'Local'}`);
  }

  function render(state) {
    mount();
    if (state.snap?.started) open = false;
    applyOpen();
    for (const [name, button] of LANGS) button.className = `seg${name === state.lang ? ' active' : ''}`;
    for (const [name, button] of RACK_MODES) button.className = `seg${name === state.rackMode ? ' active' : ''}`;
    for (const [name, button] of MODES) button.className = `seg${name === state.mode ? ' active' : ''}`;
    for (const [count, button] of PLAYERS) button.className = `seg${count === state.localPlayers ? ' active' : ''}`;
    lobbyStatus.textContent = t(state.statusKey, { room: state.room });
    connDot.className = `status-dot${state.connKind && state.connKind !== 'idle' ? ` ${state.connKind}` : ''}`;
    onlineBlock.classList.toggle('hidden', state.mode === 'local');
    localBlock.classList.toggle('hidden', state.mode !== 'local');
    roomInput.value = state.room;
    if (document.activeElement !== nameInput) nameInput.value = state.name;
    avatarButton.textContent = state.avatar || DEFAULT_AVATAR;
    timerOn.checked = state.rules.timerOn;
    turnSeconds.classList.toggle('hidden', !state.rules.timerOn);
    if (document.activeElement !== turnSeconds) turnSeconds.value = state.rules.timerSeconds;
    emojiPicker.classList.toggle('hidden', !emojiOpen);
    renderRole();
    renderTabs();
  }

  return {
    isOpen: () => open,
    open: () => {
      open = true;
      applyOpen();
    },
    close: () => {
      open = false;
      applyOpen();
    },
    toggle: () => {
      open = !open;
      applyOpen();
    },
    render,
    labels,
  };
}
