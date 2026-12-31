import { $ } from '../dom.js';
import { t } from '../i18n.js';
import { DEFAULT_AVATAR } from '../profile.js';

export function createSummary({ handlers }) {
  const modal = $('summary');
  const title = $('summary-title');
  const scores = $('summary-scores');
  const again = $('summary-again');
  const reset = $('summary-reset');
  const close = $('summary-close');

  again.addEventListener('click', () => handlers.onAgain());
  reset.addEventListener('click', () => handlers.onResetMatch());
  close.addEventListener('click', () => handlers.onCloseSummary());

  function render(state) {
    const snap = state.snap;
    const show = Boolean(snap?.ended && state.showSummary);
    modal.classList.toggle('hidden', !show);
    if (!show) return;
    const game = snap.lastGame;
    title.textContent = t('summary.title', { name: snap.players[game.winner].name });
    scores.replaceChildren(
      ...snap.players.map((player, index) => {
        const delta = game.scores[index] ?? 0;
        const row = document.createElement('div');
        row.className = `sum-row${delta > 0 ? ' winner' : ''}`;
        const name = document.createElement('span');
        name.className = 'sum-name';
        name.textContent = `${player.avatar || DEFAULT_AVATAR} ${player.name} ${t('summary.inHand', { n: player.rackCount })}`;
        const total = document.createElement('span');
        const points = snap.round?.scores?.[index] ?? 0;
        total.textContent = `${delta > 0 ? `+${delta} ` : ''}${points}`;
        row.appendChild(name);
        row.appendChild(total);
        return row;
      }),
    );
    again.classList.toggle('hidden', !state.isHost);
    reset.classList.toggle('hidden', !state.isHost);
    again.disabled = !state.isHost;
    reset.disabled = !state.isHost;
    close.classList.toggle('hidden', state.isHost);
  }

  function labels() {
    again.textContent = t('summary.again');
    reset.textContent = t('summary.reset');
    close.textContent = t('summary.close');
  }

  return { render, labels };
}
