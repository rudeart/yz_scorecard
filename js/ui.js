/* Shared pieces used by the app shell and every game: element builder, dialogs, common controls.

   A game adds itself with App.games.push({
     id, name, blurb, min, max,
     orderHint,         optional; if set, players are arranged by hand first and this text explains the order
     icon(),            element shown in the game chooser
     newGame(profiles), returns { type: id, players: [{ id, name, color, ... }], finished: false }
     upgrade(game),     optional; converts a game saved by an older version
     isValid(game),     checks a saved game before it is resumed
     open(),            resets the view when a game is started or resumed
     render(wide),      returns the scoring screen; wide is true in landscape
     canLeave(),        resolves false to stay on the scoring screen
     summary(game),     returns { rows: [{ player, rank, total, stats: [[label, value]] }], note }
     startMessage(game) optional message when a new game starts
   }) */
(function (root) {
  'use strict';
  const toastEl = document.getElementById('toast');

  /* Element builder. Strings always become text nodes, so names can never inject HTML. */
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') for (const [name, val] of Object.entries(v)) el.style.setProperty(name, val);
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
    return el;
  }

  const button = (label, onclick, cls, props) =>
    h('button', { type: 'button', class: 'btn ' + (cls || ''), onclick, ...props }, label);

  /* Black or white, whichever has more contrast on the given color. */
  function inkOn(hex) {
    const lin = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    return lum > 0.179 ? '#000000' : '#FFFFFF';
  }
  const colorVars = (hex) => ({ '--pc': hex, '--pi': inkOn(hex) });

  let toastTimer;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 1800);
  }
  const hideToast = () => toastEl.classList.remove('show');

  /* build(close) returns the dialog's children. Resolves with close()'s value, or undefined if dismissed. */
  function openDialog(label, cls, build) {
    return new Promise((resolve) => {
      let result;
      const dlg = h('dialog', { class: cls, 'aria-label': label });
      dlg.append(...build((value) => { result = value; dlg.close(); }));
      dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
      document.body.append(dlg);
      dlg.showModal();
    });
  }

  /* body is text, or an element for richer content. */
  function confirmDialog(title, body, yes, no, danger) {
    return openDialog(title, 'confirm', (close) => [
      h('h2', {}, title),
      typeof body === 'string' ? h('p', {}, body) : body,
      h('div', { class: 'actions' },
        button(no, () => close(false)),
        button(yes, () => close(true), danger ? 'danger' : 'primary')),
    ]);
  }

  /* Row of player buttons. marked is the index that gets a turn marker, if any.
     extra(index) can return one more element to show after the total. */
  function playerChips(players, totals, current, marked, go, extra) {
    return h('nav', { class: 'chips', 'aria-label': 'Player cards' }, players.map((p, k) =>
      h('button', {
        type: 'button', class: 'chip' + (k === current ? ' on' : ''), style: colorVars(p.color), 'data-key': 'chip-' + k,
        'aria-current': k === current ? 'true' : null, onclick: () => go(k),
      }, h('span', { class: 'dot', 'aria-hidden': 'true' }, k === marked ? '▶' : ''),
      h('span', { class: 'name' }, p.name), h('span', {}, String(totals[k])), extra && extra(k))));
  }

  function toggleFullscreen() {
    const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    done.catch(() => toast('Full screen is not available here'));
  }
  const fullscreenButton = () => document.fullscreenEnabled &&
    button(document.fullscreenElement ? 'Exit full screen' : 'Full screen', toggleFullscreen, 'quiet');

  root.App = {
    games: [], h, button, colorVars, toast, hideToast, openDialog, confirmDialog, playerChips, fullscreenButton,
  };
})(window);
