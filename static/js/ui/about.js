import { $ } from '../dom.js';
import { t } from '../i18n.js';

export function createAbout() {
  const modal = $('about-modal');
  const title = $('about-title');
  const handle = $('about-handle');
  let open = false;

  modal.addEventListener('click', (event) => {
    if (event.target !== modal) return;
    open = false;
    modal.classList.add('hidden');
  });

  function show() {
    open = true;
    modal.classList.remove('hidden');
  }

  function render() {
    modal.classList.toggle('hidden', !open);
  }

  function labels() {
    title.textContent = t('about.title');
    handle.textContent = t('about.handle');
    modal.setAttribute('aria-label', t('common.close'));
  }

  return { show, render, labels };
}
