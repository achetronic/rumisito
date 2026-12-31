import { $ } from './dom.js';

const VISIBLE_MS = 4000;

export function createToast() {
  const el = $('toast');
  let timer = null;

  function show(text) {
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.add('hidden'), VISIBLE_MS);
  }

  el.addEventListener('click', hide);

  function hide() {
    clearTimeout(timer);
    el.classList.add('hidden');
  }

  return { show, hide };
}
