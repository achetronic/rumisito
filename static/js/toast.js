import { $ } from './dom.js';

const VISIBLE_MS = 4000;

export function createToast() {
  const el = $('toast');
  const text = $('toast-text');
  const close = $('toast-close');
  let timer = null;

  function show(message) {
    text.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.add('hidden'), VISIBLE_MS);
  }

  el.addEventListener('click', hide);
  close.addEventListener('click', (event) => {
    event.stopPropagation?.();
    hide();
  });

  function hide() {
    clearTimeout(timer);
    el.classList.add('hidden');
  }

  return { show, hide };
}
