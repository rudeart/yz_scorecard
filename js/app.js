(function () {
  'use strict';
  const R = Rules;
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  /* The width floor stops a phone's on-screen keyboard from triggering landscape. */
  const landscape = matchMedia('(orientation: landscape) and (min-width: 560px)');

  const state = {
    screen: 'home',
    profiles: Store.loadProfiles(),
    selected: new Set(),
    game: Store.loadGame(),
    view: 0,       // index of the card shown in portrait
    pending: null, // unsubmitted change, as passed to Rules.applyChange
  };

  /* ---------- helpers ---------- */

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

  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  /* Black or white, whichever has more contrast on the given color. */
  function inkOn(hex) {
    const lin = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    return lum > 0.179 ? '#000000' : '#FFFFFF';
  }
  const colorVars = (hex) => ({ '--pc': hex, '--pi': inkOn(hex) });

  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const die = (face) => h('span', { class: 'die', 'aria-hidden': 'true' },
    Array.from({ length: 9 }, (_, i) => h('i', { class: PIPS[face].includes(i) ? 'on' : '' })));

  let toastTimer;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  const warnIfUnsaved = (ok) => { if (!ok) toast('This browser is not saving data. Progress will be lost on close.'); };
  const saveGame = () => warnIfUnsaved(Store.saveGame(state.game));
  const saveProfiles = () => warnIfUnsaved(Store.saveProfiles(state.profiles));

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

  function confirmDialog(title, text, yes, no, danger) {
    return openDialog(title, 'confirm', (close) => [
      h('h2', {}, title),
      h('p', {}, text),
      h('div', { class: 'actions' },
        button(no, () => close(false)),
        button(yes, () => close(true), danger ? 'danger' : 'primary')),
    ]);
  }

  async function okToLeavePending() {
    if (!state.pending) return true;
    const ok = await confirmDialog('Discard this change?', describePending() + ' has not been submitted.', 'Discard', 'Keep it', true);
    if (ok) state.pending = null;
    return !!ok;
  }

  /* ---------- home ---------- */

  function renderHome() {
    const { profiles, selected, game } = state;
    const count = selected.size;
    const list = profiles.map((p) => {
      const on = selected.has(p.id);
      return h('li', { class: 'profile' + (on ? ' on' : ''), style: colorVars(p.color) },
        h('button', {
          type: 'button', class: 'pick', 'aria-pressed': String(on), 'data-key': 'pick-' + p.id,
          onclick: () => { on ? selected.delete(p.id) : selected.add(p.id); render(); },
        },
        h('span', { class: 'swatch', 'aria-hidden': 'true' }, on ? '✓' : ''),
        h('span', { class: 'name' }, p.name)),
        button('Edit', () => profileForm(p), 'quiet', { 'aria-label': 'Edit ' + p.name }));
    });

    return h('main', { class: 'home' },
      h('section', { class: 'home-side' },
        h('h1', {}, 'Yahtzee Scorecard'),
        h('p', { class: 'muted' }, profiles.length ? 'Who is playing?' : 'Create a player to get started.'),
        h('div', { class: 'home-actions' },
          game && button('Resume game', resumeGame, 'resume'),
          button(count ? `Play with ${count} player${count > 1 ? 's' : ''}` : 'Play', startGame, 'primary big',
            { disabled: !count, id: 'play' }))),
      h('section', { class: 'home-list' },
        h('ul', {}, list),
        button('+ New player', () => profileForm(null), 'wide')));
  }

  async function profileForm(existing) {
    const start = existing ? existing.color
      : '#' + [0, 0, 0].map(() => (40 + Math.floor(Math.random() * 180)).toString(16).padStart(2, '0')).join('').toUpperCase();
    const result = await openDialog(existing ? 'Edit player' : 'New player', 'profile-form', (close) => {
      const rgb = [1, 3, 5].map((i) => parseInt(start.slice(i, i + 2), 16));
      const hex = () => '#' + rgb.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase();
      const name = h('input', { type: 'text', id: 'pname', maxlength: 20, autocomplete: 'off', value: existing ? existing.name : '' });
      const error = h('p', { class: 'error', role: 'alert' });
      const previewName = h('span', { class: 'name' });
      const hexText = h('span', { class: 'hex' });
      const preview = h('div', { class: 'preview' }, previewName, hexText);
      const sliders = ['Red', 'Green', 'Blue'].map((label, i) => {
        const out = h('output', {}, String(rgb[i]));
        const input = h('input', {
          type: 'range', min: 0, max: 255, value: rgb[i], 'aria-label': label,
          oninput: () => { rgb[i] = Number(input.value); out.textContent = input.value; update(); },
        });
        return { row: h('label', { class: 'slider' }, h('span', {}, label), input, out), input, i };
      });
      function update() {
        previewName.textContent = name.value.trim() || 'Player';
        hexText.textContent = hex();
        for (const [k, v] of Object.entries(colorVars(hex()))) preview.style.setProperty(k, v);
        sliders.forEach(({ input, i }) => {
          const end = (n) => `rgb(${rgb.map((c, j) => (j === i ? n : c)).join(',')})`;
          input.style.setProperty('--track', `linear-gradient(90deg, ${end(0)}, ${end(255)})`);
        });
      }
      name.addEventListener('input', () => { error.textContent = ''; update(); });
      update();
      const submit = (e) => {
        e.preventDefault();
        const value = name.value.trim().replace(/\s+/g, ' ');
        const taken = state.profiles.some((p) => p !== existing && p.name.toLowerCase() === value.toLowerCase());
        if (!value || taken) {
          error.textContent = value ? 'Another player already has that name.' : 'Enter a name.';
          name.focus();
          return;
        }
        close({ name: value, color: hex() });
      };
      return [h('form', { onsubmit: submit, novalidate: true },
        h('div', { class: 'form-main' },
          h('h2', {}, existing ? 'Edit player' : 'New player'),
          h('label', { for: 'pname' }, 'Name'), name, error, preview),
        h('div', { class: 'form-color' }, sliders.map((s) => s.row)),
        h('div', { class: 'actions' },
          existing && button('Delete', () => close('delete'), 'danger-text'),
          button('Cancel', () => close()),
          h('button', { type: 'submit', class: 'btn primary' }, 'Save player')))];
    });

    if (!result) return;
    if (result === 'delete') {
      if (!await confirmDialog(`Delete ${existing.name}?`, 'This removes the player profile. A game in progress is not affected.', 'Delete', 'Cancel', true)) return;
      state.profiles = state.profiles.filter((p) => p !== existing);
      state.selected.delete(existing.id);
    } else if (existing) {
      Object.assign(existing, result);
    } else {
      const profile = { id: newId(), ...result };
      state.profiles.push(profile);
      state.selected.add(profile.id);
    }
    saveProfiles();
    render();
  }

  async function startGame() {
    if (state.game && !await confirmDialog('Start a new game?', 'The game in progress will be lost.', 'Start new game', 'Cancel', true)) return;
    state.game = R.newGame(state.profiles.filter((p) => state.selected.has(p.id)));
    saveGame();
    openGame();
    toast(`${state.game.players[0].name} goes first`);
  }
  function openGame() {
    state.screen = 'game';
    state.pending = null;
    state.view = Math.max(0, R.currentIndex(state.game));
    keepAwake();
    render();
    window.scrollTo(0, 0);
  }
  const resumeGame = () => openGame();

  /* ---------- game ---------- */

  const isPending = (i, cat) => !!state.pending && state.pending.player === i && state.pending.cat === cat;

  function describePending() {
    const { player, cat, value, addBonus } = state.pending;
    const name = state.game.players[player].name;
    if (cat === R.BONUS_ID) return `${name}: ${value} Yahtzee bonus${value === 1 ? '' : 'es'}`;
    return `${name}: ${R.category(cat).label} ${value === null ? 'cleared' : value}${addBonus ? ' +100' : ''}`;
  }

  /* One tappable score box; the same button is used in both layouts. */
  function scoreCell(i, cat, extra) {
    const p = state.game.players[i];
    const isBonus = cat === R.BONUS_ID;
    const saved = isBonus ? p.yahtzeeBonus * 100 : p.scores[cat];
    const unset = saved === null;
    const mine = isPending(i, cat);
    const bonusAdded = isBonus && state.pending && state.pending.player === i && state.pending.addBonus;
    let shown = saved;
    if (mine) shown = isBonus ? state.pending.value * 100 : state.pending.value;
    if (bonusAdded) shown = saved + 100;
    const label = isBonus ? 'Yahtzee bonus' : R.category(cat).label;
    return h('button', {
      type: 'button',
      class: 'cell' + (unset ? ' unset' : '') + (mine || bonusAdded ? ' pending' : ''),
      'data-key': `${i}-${cat}`,
      disabled: isBonus ? R.maxYahtzeeBonus(p) < 1 : unset && i !== R.currentIndex(state.game),
      'aria-label': `${p.name}, ${label}: ${shown === null ? 'not scored' : shown}${mine || bonusAdded ? ', not submitted' : ''}`,
      onclick: () => (isBonus ? pickBonus(i) : pickScore(i, cat)),
      ...extra,
    }, h('span', { class: 'val' }, shown === null ? '–' : String(shown)));
  }

  const catLabel = (c) => [c.face ? die(c.face) : null, h('span', { class: 'lbl' }, c.label)];

  const finishButton = () => button('Finish game', askFinish, 'primary', { id: 'finish' });
  const homeButton = () => button('Home', async () => {
    if (await okToLeavePending()) { state.screen = 'home'; }
    render();
  }, 'quiet');

  function pendingBar() {
    return h('div', { class: 'pending-bar' },
      h('span', { class: 'what' }, describePending()),
      button('Cancel', () => { state.pending = null; render(); }),
      button('Submit', submit, 'primary', { id: 'submit' }));
  }

  function renderCard() {
    const { game, pending } = state;
    const n = game.players.length;
    const cur = R.currentIndex(game);
    const i = Math.min(state.view, n - 1);
    const p = game.players[i];
    const t = R.totals(p);
    const go = async (to) => {
      if (to !== i && await okToLeavePending()) state.view = to;
      render();
    };
    const row = (c) => {
      const cell = scoreCell(i, c.id);
      cell.prepend(h('span', { class: 'rowlabel' }, catLabel(c)));
      return cell;
    };
    const sum = (label, value, cls) => h('div', { class: 'sum ' + (cls || '') }, h('span', {}, label), h('span', { class: 'val' }, value));
    const bonusCell = scoreCell(i, R.BONUS_ID);
    bonusCell.prepend(h('span', { class: 'rowlabel' }, h('span', { class: 'lbl' }, 'Yahtzee bonus')));
    const cats = (section) => R.CATEGORIES.filter((c) => c.section === section).map(row);

    let status = 'All 13 turns done. Check the scores, then finish.';
    if (cur === i) status = 'Your turn. Tap a box to score it.';
    else if (cur >= 0) status = `${game.players[cur].name} is up. Tap a filled box to correct it.`;

    return h('main', { class: 'game card-view', style: colorVars(p.color) },
      h('header', { class: 'card-head' },
        h('div', { class: 'topline' }, homeButton(), h('span', {}, `Round ${R.round(game)} of ${R.ROUNDS}`)),
        h('div', { class: 'who' }, h('h1', { class: 'name' }, p.name), h('span', { class: 'grand' }, String(t.total))),
        h('p', { class: 'status' }, status)),
      n > 1 && h('nav', { class: 'chips', 'aria-label': 'Player cards' }, game.players.map((q, k) =>
        h('button', {
          type: 'button', class: 'chip' + (k === i ? ' on' : ''), style: colorVars(q.color), 'data-key': 'chip-' + k,
          'aria-current': k === i ? 'true' : null, onclick: () => go(k),
        }, h('span', { class: 'dot', 'aria-hidden': 'true' }, k === cur ? '▶' : ''),
        h('span', { class: 'name' }, q.name), h('span', {}, String(R.totals(q).total))))),
      h('section', { class: 'rows' },
        cats('upper'),
        sum('Upper subtotal', `${t.upper} / ${R.UPPER_TARGET}`),
        sum('Upper bonus', String(t.upperBonus)),
        cats('lower'),
        bonusCell,
        sum('Total', String(t.total), 'total')),
      h('footer', { class: 'dock' },
        pending && pendingBar(),
        !pending && cur < 0 && finishButton(),
        n > 1 && h('div', { class: 'nav' },
          button('‹ Previous', () => go((i + n - 1) % n), '', { 'data-key': 'prev' }),
          cur >= 0 && cur !== i && button('Current turn', () => go(cur), 'resume', { id: 'back-current' }),
          button('Next ›', () => go((i + 1) % n), '', { 'data-key': 'next' }))));
  }

  function renderBoard() {
    const { game, pending } = state;
    const cur = R.currentIndex(game);
    const ts = game.players.map(R.totals);
    const at = (row, col) => ({ 'grid-row': row, 'grid-column': col });

    const half = (section, sums) => {
      const cats = R.CATEGORIES.filter((c) => c.section === section);
      const out = [h('div', { class: 'corner', style: at(1, 1) }, section === 'upper' ? 'Upper' : 'Lower')];
      game.players.forEach((p, i) => out.push(h('div', {
        class: 'colhead', style: { ...at(1, i + 2), ...colorVars(p.color) }, title: p.name,
      }, h('span', { class: 'name' }, p.name), h('span', { class: 'grand' }, String(ts[i].total)))));
      cats.forEach((c, r) => {
        const open = cur >= 0 && game.players[cur].scores[c.id] === null;
        out.push(h('div', { class: 'rowlabel' + (open ? ' unset' : ''), style: at(r + 2, 1) }, catLabel(c)));
        game.players.forEach((_, i) => out.push(scoreCell(i, c.id, { style: at(r + 2, i + 2) })));
      });
      sums.forEach(([label, value], k) => {
        const r = cats.length + 2 + k;
        out.push(h('div', { class: 'rowlabel sumlabel', style: at(r, 1) }, h('span', { class: 'lbl' }, label)));
        game.players.forEach((_, i) => out.push(value === R.BONUS_ID
          ? scoreCell(i, R.BONUS_ID, { style: at(r, i + 2) })
          : h('div', { class: 'cell sumcell', style: at(r, i + 2) }, String(value(ts[i])))));
      });
      if (cur >= 0) out.push(h('div', { class: 'turn-outline', style: { 'grid-row': '1 / -1', 'grid-column': cur + 2, ...colorVars(game.players[cur].color) } }));
      return h('section', { class: 'half', 'aria-label': section + ' section' }, out);
    };

    const canFull = document.fullscreenEnabled;
    return h('main', { class: 'game board', style: { '--n': game.players.length } },
      h('header', { class: 'bar' },
        homeButton(),
        pending ? pendingBar() : [
          h('span', { class: 'turn' }, cur >= 0
            ? [h('span', { class: 'swatch', style: colorVars(game.players[cur].color), 'aria-hidden': 'true' }),
              h('strong', { class: 'name' }, `${game.players[cur].name}'s turn`)]
            : 'All 13 turns done'),
          h('span', { class: 'muted' }, `Round ${R.round(game)} of ${R.ROUNDS}`),
          cur < 0 && finishButton(),
          canFull && button(document.fullscreenElement ? 'Exit full screen' : 'Full screen', toggleFullscreen, 'quiet'),
        ]),
      h('div', { class: 'halves' },
        half('upper', [
          ['Subtotal', (t) => t.upper],
          [`Bonus (${R.UPPER_TARGET}+)`, (t) => t.upperBonus],
          ['Upper total', (t) => t.upper + t.upperBonus],
        ]),
        half('lower', [
          ['Yahtzee bonus', R.BONUS_ID],
          ['Lower total', (t) => t.lower + t.yahtzeeBonus],
        ])));
  }

  function picker(title, hint, color, options, current, extras) {
    return openDialog(title, 'picker', (close) => {
      const extra = extras ? extras(close) : {};
      return [
        h('div', { class: 'picker-head', style: colorVars(color) }, h('h2', {}, title), hint && h('p', {}, hint)),
        extra.top,
        h('div', { class: 'options' + (options.length <= 7 ? ' few' : '') }, options.map((o) =>
          button(String(o.label), () => close({ value: o.value, ...(extra.read ? extra.read() : {}) }),
            o.value === current ? 'chosen' : '', { 'aria-pressed': String(o.value === current) }))),
        h('div', { class: 'actions' }, extra.action, button('Close', () => close())),
      ].filter(Boolean);
    });
  }

  function setPending(change) {
    state.pending = change;
    state.view = change.player;
    render();
  }

  async function pickScore(i, cat) {
    const p = state.game.players[i];
    const c = R.category(cat);
    const saved = p.scores[cat];
    const mine = isPending(i, cat);
    let box = null;
    const result = await picker(`${p.name}: ${c.label}`, c.hint || `Total of all ${c.label.toLowerCase()}`, p.color,
      R.validScores(cat).map((v) => ({ label: v, value: v })), mine ? state.pending.value : saved,
      (close) => {
        const out = {};
        if (saved === null && p.scores.yahtzee === 50) {
          box = h('input', { type: 'checkbox', id: 'extra' });
          box.checked = mine && !!state.pending.addBonus;
          out.top = h('label', { class: 'extra' }, box, 'Extra Yahtzee this turn (+100)');
          out.read = () => ({ addBonus: box.checked });
        }
        if (saved !== null) out.action = button('Clear box', () => close({ value: null }), 'danger-text');
        return out;
      });
    if (!result) return;
    if (result.value === saved) { state.pending = null; render(); return; }
    setPending({ player: i, cat, value: result.value, addBonus: !!result.addBonus });
  }

  async function pickBonus(i) {
    const p = state.game.players[i];
    const options = Array.from({ length: R.maxYahtzeeBonus(p) + 1 }, (_, n) => ({ label: n * 100, value: n }));
    const result = await picker(`${p.name}: Yahtzee bonus`, '100 for each Yahtzee after the first', p.color, options,
      isPending(i, R.BONUS_ID) ? state.pending.value : p.yahtzeeBonus);
    if (!result) return;
    if (result.value === p.yahtzeeBonus) { state.pending = null; render(); return; }
    setPending({ player: i, cat: R.BONUS_ID, value: result.value });
  }

  async function submit() {
    const change = state.pending;
    if (!change) return;
    const before = state.game.players[change.player];
    if (change.cat === 'yahtzee' && before.yahtzeeBonus > 0 && change.value !== 50) {
      if (!await confirmDialog('Remove Yahtzee bonuses?', `Without a 50 in Yahtzee, ${before.name} also loses ${before.yahtzeeBonus * 100} bonus points.`, 'Submit anyway', 'Go back', true)) return;
    }
    const next = R.applyChange(state.game, change);
    if (!next) { state.pending = null; render(); toast('That change is not allowed'); return; }
    const filled = change.cat !== R.BONUS_ID && before.scores[change.cat] === null;
    state.game = next;
    state.pending = null;
    const cur = R.currentIndex(next);
    if (filled && cur >= 0) state.view = cur;
    saveGame();
    render();
    if (filled && cur < 0) { askFinish(); return; }
    if (filled) window.scrollTo(0, 0);
    if (change.value === null && next.players[change.player].yahtzeeBonus > 0) toast('Box cleared. Check the Yahtzee bonus is still right.');
    else if (filled && next.players.length > 1) toast(`${next.players[cur].name}'s turn`);
    else toast('Saved');
  }

  async function askFinish() {
    if (await confirmDialog('End game?', 'Everyone has completed 13 turns.', 'End game', 'Review cards')) {
      state.game = { ...state.game, finished: true };
      saveGame();
      state.screen = 'summary';
      render();
      window.scrollTo(0, 0);
    }
  }

  /* ---------- summary ---------- */

  function renderSummary() {
    const rows = R.ranking(state.game);
    const winners = rows.filter((r) => r.rank === 1).map((r) => r.player.name);
    let title = `${winners[0]} wins!`;
    if (rows.length === 1) title = 'Game complete';
    else if (winners.length > 1) title = `${winners.slice(0, -1).join(', ')} and ${winners[winners.length - 1]} tie!`;
    const stat = (label, value) => h('div', {}, h('dt', {}, label), h('dd', {}, String(value)));
    return h('main', { class: 'summary', style: { '--n': rows.length } },
      h('section', { class: 'summary-side' },
        h('p', { class: 'muted' }, 'Final scores'),
        h('h1', {}, title),
        button('Return home', () => {
          state.game = null;
          Store.saveGame(null);
          state.screen = 'home';
          render();
        }, 'primary big', { id: 'return-home' })),
      h('ol', { class: 'results' }, rows.map(({ player, totals: t, rank }) =>
        h('li', { class: rank === 1 ? 'win' : '', style: colorVars(player.color) },
          h('span', { class: 'rank' }, String(rank)),
          h('span', { class: 'name' }, player.name),
          h('dl', {}, stat('Upper', t.upper), stat('Upper bonus', t.upperBonus), stat('Lower', t.lower), stat('Yahtzee bonus', t.yahtzeeBonus)),
          h('span', { class: 'grand' }, String(t.total))))));
  }

  /* ---------- shell ---------- */

  function render() {
    toastEl.classList.remove('show'); // any message about the previous screen is stale
    const active = document.activeElement;
    const key = active && active.dataset && active.dataset.key;
    const chips = app.querySelector('.chips');
    const chipScroll = chips ? chips.scrollLeft : 0;
    let view;
    if (state.screen === 'game') view = landscape.matches ? renderBoard() : renderCard();
    else if (state.screen === 'summary') view = renderSummary();
    else view = renderHome();
    app.replaceChildren(view);
    const newChips = app.querySelector('.chips');
    if (newChips) {
      newChips.scrollLeft = chipScroll;
      const on = newChips.querySelector('.on');
      if (on.offsetLeft < newChips.scrollLeft || on.offsetLeft + on.offsetWidth > newChips.scrollLeft + newChips.clientWidth) {
        newChips.scrollLeft = on.offsetLeft - 16;
      }
    }
    if (key) {
      const again = app.querySelector(`[data-key="${key}"]`);
      if (again) again.focus({ preventScroll: true });
    }
  }

  /* Best effort: unsupported or refused requests are fine to ignore. */
  let wakeLock = null;
  async function keepAwake() {
    if (state.screen !== 'game' || !navigator.wakeLock || (wakeLock && !wakeLock.released)) return;
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* ignored */ }
  }
  function toggleFullscreen() {
    const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    done.catch(() => toast('Full screen is not available here'));
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
  document.addEventListener('fullscreenchange', render);
  landscape.addEventListener('change', render);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* app still works online */ });
  }

  if (state.game && state.game.finished) state.screen = 'summary';
  render();
})();
