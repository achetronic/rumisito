import { $ } from '../dom.js';
import { t } from '../i18n.js';
import { DEFAULT_AVATAR } from '../profile.js';

export function createHud({ onSettings, onRoster }) {
  const brandName = $('brand-name');
  const settingsButton = $('settings-btn');
  const rosterButton = $('roster-btn');
  const centerButton = $('center-btn');
  const turnPill = $('turn-pill');
  const turnAvatar = $('turn-avatar');
  const turnText = $('turn-text');
  const turnTimer = $('turn-timer');

  settingsButton.addEventListener('click', () => onSettings());
  rosterButton.addEventListener('click', () => onRoster());

  function clockText(snap) {
    if (!snap?.started || snap.ended || snap.turnTimerSeconds <= 0) return '';
    const left = Math.max(0, Math.ceil((snap.turnEndsAt - Date.now()) / 1000));
    return `${left}s`;
  }

  function render(state) {
    const snap = state.snap;
    const inGame = Boolean(snap?.started);
    const showRoster = Boolean(snap && (snap.started || snap.ended));
    rosterButton.classList.toggle('hidden', !showRoster);
    const yourTurn = Boolean(inGame && !snap.ended && snap.turn === snap.you && !state.curtain);
    turnPill.classList.toggle('hidden', !inGame || snap.ended);
    if (!inGame || snap.ended) return;
    const onTurn = snap.players[snap.turn];
    const mine = yourTurn && !state.local;
    turnAvatar.textContent = onTurn.avatar || DEFAULT_AVATAR;
    turnText.textContent = mine ? t('turn.mine') : t('turn.other', { name: onTurn.name });
    turnPill.classList.toggle('my-turn', mine);
    const clock = clockText(snap);
    turnTimer.textContent = clock;
    turnTimer.classList.toggle('low', Number.parseInt(clock, 10) <= 5);
  }

  function tick(state) {
    const snap = state.snap;
    if (!snap?.started || snap.ended) return;
    const clock = clockText(snap);
    turnTimer.textContent = clock;
    turnTimer.classList.toggle('low', Number.parseInt(clock, 10) <= 5);
  }

  function labels() {
    brandName.textContent = t('app.name');
    settingsButton.setAttribute('title', t('hud.settings'));
    centerButton.setAttribute('title', t('hud.center'));
    centerButton.setAttribute('aria-label', t('hud.center'));
    rosterButton.setAttribute('title', t('hud.roster'));
  }

  return { render, tick, labels };
}
