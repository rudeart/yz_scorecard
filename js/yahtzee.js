/* Yahtzee scoring screens. */
(function () {
  'use strict';
  const R = YahtzeeRules;
  const { h, button, colorVars, toast, openDialog, confirmDialog } = App;

  let view = 0;       // index of the card shown in portrait
  let pending = null; // unsubmitted change, as passed to YahtzeeRules.applyChange

  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const die = (face) => h('span', { class: 'die', 'aria-hidden': 'true' },
    Array.from({ length: 9 }, (_, i) => h('i', { class: PIPS[face].includes(i) ? 'on' : '' })));

  const currentGame = () => App.state.game;
  const isPending = (i, cat) => !!pending && pending.player === i && pending.cat === cat;

  function setPending(change) {
    pending = change;
    if (change) view = change.player;
    App.render();
  }

  function describePending() {
    const { player, cat, value, addBonus } = pending;
    const name = currentGame().players[player].name;
    if (cat === R.BONUS_ID) return `${name}: ${value} Yahtzee bonus${value === 1 ? '' : 'es'}`;
    return `${name}: ${R.category(cat).label} ${value === null ? 'cleared' : value}${addBonus ? ' +100' : ''}`;
  }

  async function okToLeavePending() {
    if (!pending) return true;
    const ok = await confirmDialog('Discard this change?', describePending() + ' has not been submitted.', 'Discard', 'Keep it', true);
    if (ok) pending = null;
    return !!ok;
  }

  /* One tappable score box; the same button is used in both layouts. */
  function scoreCell(i, cat, extra) {
    const p = currentGame().players[i];
    const isBonus = cat === R.BONUS_ID;
    const saved = isBonus ? p.yahtzeeBonus * 100 : p.scores[cat];
    const unset = saved === null;
    const mine = isPending(i, cat);
    const bonusAdded = isBonus && pending && pending.player === i && pending.addBonus;
    let shown = saved;
    if (mine) shown = isBonus ? pending.value * 100 : pending.value;
    if (bonusAdded) shown = saved + 100;
    const label = isBonus ? 'Yahtzee bonus' : R.category(cat).label;
    return h('button', {
      type: 'button',
      class: 'cell' + (unset ? ' unset' : '') + (mine || bonusAdded ? ' pending' : ''),
      'data-key': `${i}-${cat}`,
      disabled: isBonus ? R.maxYahtzeeBonus(p) < 1 : unset && i !== R.currentIndex(currentGame()),
      'aria-label': `${p.name}, ${label}: ${shown === null ? 'not scored' : shown}${mine || bonusAdded ? ', not submitted' : ''}`,
      onclick: () => (isBonus ? pickBonus(i) : pickScore(i, cat)),
      ...extra,
    }, h('span', { class: 'val' }, shown === null ? '–' : String(shown)));
  }

  const catLabel = (c) => [c.face ? die(c.face) : null, h('span', { class: 'lbl' }, c.label)];
  const finishButton = () => button('Finish game', askFinish, 'primary', { id: 'finish' });

  function pendingBar() {
    return h('div', { class: 'pending-bar' },
      h('span', { class: 'what' }, describePending()),
      button('Cancel', () => setPending(null)),
      button('Submit', submit, 'primary', { id: 'submit' }));
  }

  function renderCard() {
    const game = currentGame();
    const n = game.players.length;
    const cur = R.currentIndex(game);
    const i = Math.min(view, n - 1);
    const p = game.players[i];
    const t = R.totals(p);
    const go = async (to) => {
      if (to !== i && await okToLeavePending()) view = to;
      App.render();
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
        h('div', { class: 'topline' }, App.homeButton(), h('span', {}, `Round ${R.round(game)} of ${R.ROUNDS}`)),
        h('div', { class: 'who' }, h('h1', { class: 'name' }, p.name), h('span', { class: 'grand' }, String(t.total))),
        h('p', { class: 'status' }, status)),
      n > 1 && App.playerChips(game.players, game.players.map((q) => R.totals(q).total), i, cur, go),
      h('section', { class: 'rows', 'data-scroll': 'yahtzee-' + i },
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
    const game = currentGame();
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

    return h('main', { class: 'game board', style: { '--n': game.players.length } },
      h('header', { class: 'bar' },
        App.homeButton(),
        pending ? pendingBar() : [
          h('span', { class: 'turn' }, cur >= 0
            ? [h('span', { class: 'swatch', style: colorVars(game.players[cur].color), 'aria-hidden': 'true' }),
              h('strong', { class: 'name' }, `${game.players[cur].name}'s turn`)]
            : 'All 13 turns done'),
          h('span', { class: 'muted' }, `Round ${R.round(game)} of ${R.ROUNDS}`),
          cur < 0 && finishButton(),
          App.fullscreenButton(),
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

  async function pickScore(i, cat) {
    const p = currentGame().players[i];
    const c = R.category(cat);
    const saved = p.scores[cat];
    const mine = isPending(i, cat);
    const result = await picker(`${p.name}: ${c.label}`, c.hint || `Total of all ${c.label.toLowerCase()}`, p.color,
      R.validScores(cat).map((v) => ({ label: v, value: v })), mine ? pending.value : saved,
      (close) => {
        const out = {};
        if (saved === null && p.scores.yahtzee === 50) {
          const box = h('input', { type: 'checkbox', id: 'extra' });
          box.checked = mine && !!pending.addBonus;
          out.top = h('label', { class: 'extra' }, box, 'Extra Yahtzee this turn (+100)');
          out.read = () => ({ addBonus: box.checked });
        }
        if (saved !== null) out.action = button('Clear box', () => close({ value: null }), 'danger-text');
        return out;
      });
    if (!result) return;
    setPending(result.value === saved ? null : { player: i, cat, value: result.value, addBonus: !!result.addBonus });
  }

  async function pickBonus(i) {
    const p = currentGame().players[i];
    const options = Array.from({ length: R.maxYahtzeeBonus(p) + 1 }, (_, n) => ({ label: n * 100, value: n }));
    const result = await picker(`${p.name}: Yahtzee bonus`, '100 for each Yahtzee after the first', p.color, options,
      isPending(i, R.BONUS_ID) ? pending.value : p.yahtzeeBonus);
    if (!result) return;
    setPending(result.value === p.yahtzeeBonus ? null : { player: i, cat: R.BONUS_ID, value: result.value });
  }

  async function submit() {
    const change = pending;
    if (!change) return;
    const before = currentGame().players[change.player];
    if (change.cat === 'yahtzee' && before.yahtzeeBonus > 0 && change.value !== 50) {
      if (!await confirmDialog('Remove Yahtzee bonuses?', `Without a 50 in Yahtzee, ${before.name} also loses ${before.yahtzeeBonus * 100} bonus points.`, 'Submit anyway', 'Go back', true)) return;
    }
    const next = R.applyChange(currentGame(), change);
    pending = null;
    if (!next) { App.render(); toast('That change is not allowed'); return; }
    const filled = change.cat !== R.BONUS_ID && before.scores[change.cat] === null;
    App.state.game = next;
    const cur = R.currentIndex(next);
    if (filled && cur >= 0) view = cur;
    App.render();
    App.saveGame();
    if (filled && cur < 0) { askFinish(); return; }
    if (change.value === null && next.players[change.player].yahtzeeBonus > 0) toast('Box cleared. Check the Yahtzee bonus is still right.');
    else if (filled && next.players.length > 1) toast(`${next.players[cur].name}'s turn`);
    else toast('Saved');
  }

  async function askFinish() {
    if (await confirmDialog('End game?', 'Everyone has completed 13 turns.', 'End game', 'Review cards')) App.finishGame();
  }

  App.games.push({
    id: 'yahtzee',
    name: 'Yahtzee',
    blurb: 'Any number of players, 13 turns each',
    min: 1,
    max: Infinity,
    icon: () => die(5),
    newGame: (profiles) => R.newGame(profiles),
    isValid: R.isValid,
    open() { pending = null; view = Math.max(0, R.currentIndex(currentGame())); },
    render: (wide) => (wide ? renderBoard() : renderCard()),
    canLeave: okToLeavePending,
    startMessage: (game) => `${game.players[0].name} goes first`,
    summary: (game) => ({
      rows: R.ranking(game).map(({ player, rank, totals: t }) => ({
        player, rank, total: t.total,
        stats: [['Upper', t.upper], ['Upper bonus', t.upperBonus], ['Lower', t.lower], ['Yahtzee bonus', t.yahtzeeBonus]],
      })),
    }),
  });
})();
