import { $ } from '../dom.js';
import { t } from '../i18n.js';
import { DEFAULT_AVATAR } from '../profile.js';

export function createRoster() {
  const roster = $('roster');
  const title = $('roster-title');
  const content = $('roster-content');
  const close = $('close-roster');
  let open = false;

  close.addEventListener('click', () => {
    open = false;
    roster.classList.add('hidden');
  });

  function rosterItem(player, index, snap) {
    const item = document.createElement('div');
    const isTurn = Boolean(snap?.started && !snap.ended && snap.turn === index);
    item.className = `roster-item${isTurn ? ' turn' : ''}`;
    const avatar = document.createElement('span');
    avatar.className = 'avatar avatar-sm';
    avatar.textContent = player.avatar || DEFAULT_AVATAR;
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
    if (snap?.started) {
      if (!player.hasMeld) {
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.setAttribute('title', t('roster.needMeld'));
        meta.appendChild(dot);
      }
      const count = document.createElement('span');
      count.textContent = t('roster.tiles', { n: player.rackCount });
      meta.appendChild(count);
    } else {
      meta.textContent = snap?.readies?.[index] ? t('roster.ready') : '';
    }
    item.appendChild(avatar);
    item.appendChild(left);
    item.appendChild(meta);
    return item;
  }

  function render(state) {
    roster.classList.toggle('hidden', !open);
    const snap = state.snap;
    const players = snap?.players ?? [];
    const order = players
      .map((_, index) => index)
      .sort((a, b) => (snap.round.scores[b] ?? 0) - (snap.round.scores[a] ?? 0) || a - b);
    const nodes = order.map((index) => rosterItem(players[index], index, snap));
    const history = snap?.round?.history ?? [];
    if (snap?.round && players.length > 0) {
      const head = document.createElement('div');
      head.className = 'roster-summary';
      const round = document.createElement('span');
      round.textContent = t('roster.round', { n: history.length + 1 });
      head.appendChild(round);
      nodes.unshift(head);
    }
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
          cell.textContent = `${player.avatar || DEFAULT_AVATAR} ${entry.scores[playerIndex]}`;
          scores.appendChild(cell);
        });
        row.appendChild(round);
        row.appendChild(scores);
        section.appendChild(row);
      });
      nodes.push(section);
    }
    content.replaceChildren(...nodes);
  }

  function labels() {
    title.textContent = t('roster.title');
  }

  return {
    toggle: () => {
      open = !open;
      roster.classList.toggle('hidden', !open);
    },
    close: () => {
      open = false;
      roster.classList.add('hidden');
    },
    render,
    labels,
  };
}
