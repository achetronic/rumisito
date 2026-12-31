import { getLang } from '../i18n.js';
import { createToast } from '../toast.js';
import { createBoard } from './board.js';
import { createDrag } from './drag.js';
import { createSettings } from './settings.js';
import { createAbout } from './about.js';
import { createRoster } from './roster.js';
import { createSummary } from './summary.js';
import { createHud } from './hud.js';
import { createDock } from './dock.js';
import { createCurtain } from './curtain.js';
import { initSplash } from './splash.js';

export function createView(handlers) {
  let lastState = null;
  let langShown = '';
  const getState = () => lastState;

  initSplash();
  const toast = createToast();
  const board = createBoard();
  const drag = createDrag({ board, handlers, getState });
  const about = createAbout();
  const roster = createRoster();
  const settings = createSettings({ handlers, openAbout: () => about.show() });
  const summary = createSummary({ handlers });
  const hud = createHud({
    onSettings: () => {
      settings.toggle();
      roster.close();
    },
    onRoster: () => {
      roster.toggle();
      settings.close();
    },
  });
  const curtain = createCurtain({ handlers });
  const dock = createDock({
    handlers,
    attachTile: drag.attachTile,
    rerender: () => {
      if (lastState) render(lastState);
    },
  });

  function labels() {
    settings.labels();
    about.labels();
    roster.labels();
    summary.labels();
    hud.labels();
    dock.labels();
    curtain.labels();
  }

  function render(state) {
    lastState = state;
    if (langShown !== getLang()) {
      langShown = getLang();
      labels();
    }
    if (!(state.snap && (state.snap.started || state.snap.ended))) roster.close();
    settings.render(state);
    about.render();
    roster.render(state);
    summary.render(state);
    hud.render(state);
    board.render(state, {
      onTile: handlers.onTile,
      onSet: handlers.onSet,
      tile: drag.attachTile,
      set: drag.attachSet,
    });
    dock.render(state);
    curtain.render(state);
    if (state.message) toast.show(state.message);
    else toast.hide();
  }

  function tick(state) {
    hud.tick(state);
  }

  return { render, tick };
}
