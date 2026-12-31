import { $ } from '../dom.js';
import { t } from '../i18n.js';

export function createCurtain({ handlers }) {
  const curtain = $('curtain');
  const name = $('curtain-name');
  const ok = $('curtain-ok');

  ok.addEventListener('click', () => handlers.onCurtainOk());

  function render(state) {
    curtain.hidden = !state.curtain;
    name.textContent = state.curtain;
  }

  function labels() {
    ok.textContent = t('game.ready');
  }

  return { render, labels };
}
