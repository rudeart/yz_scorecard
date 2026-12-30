/* Qwirkle scoring screens. */
(function () {
  'use strict';
  const Q = QwirkleRules;
  const { h, button, colorVars, toast, confirmDialog } = App;

  let view = 0;       // whose turns are shown
  let pending = null; // unsubmitted turn: { player, index, lines, out }

  const currentGame = () => App.state.game;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function gameIcon() {
    const holder = h('span', { class: 'card-icon', 'aria-hidden': 'true' });
    const tile = (x, y, shape) => `<rect x="${x}" y="${y}" width="22" height="22" rx="4" fill="#1A1A1A" stroke="#5A625F"/>${shape}`;
    holder.innerHTML = `<svg viewBox="0 0 48 48">${
      tile(1, 1, '<circle cx="12" cy="12" r="6.500" fill="#E5383B"/>')}${
      tile(25, 1, '<path d="M36 4l8 8-8 8-8-8z" fill="#3A86FF"/>')}${
      tile(1, 25, '<rect x="6" y="30" width="12" height="12" fill="#43AA3C"/>')}${
      tile(25, 25, '<path d="M36 28l2.300 5.100 5.500.6-4.100 3.700 1.200 5.400-4.900-2.800-4.900 2.800 1.200-5.400-4.100-3.700 5.500-.6z" fill="#FFC21A"/>')}</svg>`;
    return holder;
  }

  /* ---------- actions ---------- */

  const isEdit = () => !!pending && pending.index < currentGame().players[pending.player].turns.length;

  function setPending(change) {
    pending = change;
    if (change) view = change.player;
    App.render();
  }

  async function okToLeavePending() {
    if (!pending) return true;
    const ok = await confirmDialog('Discard this turn?', `${currentGame().players[pending.player].name}: ${Q.turnPoints(pending)} points has not been submitted.`, 'Discard', 'Keep it', true);
    if (ok) pending = null;
    return !!ok;
  }

  async function go(to) {
    if (to !== view && await okToLeavePending()) view = to;
    App.render();
  }

  async function editTurn(player, index) {
    if (pending && pending.player === player && pending.index === index) return;
    if (!await okToLeavePending()) return;
    const turn = currentGame().players[player].turns[index];
    setPending({ player, index, lines: turn.lines.slice(), out: turn.out });
  }

  /* The turn being entered, or an empty one for the current player. */
  const draft = () => pending || { player: view, index: currentGame().players[view].turns.length, lines: [], out: false };

  function changeLines(lines) {
    const d = draft();
    setPending({ ...d, lines, out: d.out && lines.length > 0 });
  }

  function undoLine() {
    const lines = pending.lines.slice(0, -1);
    if (!lines.length && !isEdit()) setPending(null);
    else changeLines(lines);
  }

  function submit() {
    const change = pending;
    if (!change) return;
    const adding = !isEdit();
    const next = Q.setTurn(currentGame(), change.player, change.index, change);
    pending = null;
    if (!next) { App.render(); toast('That turn is not allowed'); return; }
    App.state.game = next;
    const cur = Q.currentIndex(next);
    if (adding && cur >= 0) view = cur;
    App.render();
    App.saveGame();
    if (change.out) askFinish();
    else toast(adding ? `${next.players[cur].name}'s turn` : 'Saved');
  }

  async function removeTurn() {
    const { player, index } = pending;
    if (!await confirmDialog('Remove this turn?', `Turn ${index + 1} for ${currentGame().players[player].name} will be deleted, and it will be their turn again.`, 'Remove', 'Keep it', true)) return;
    App.state.game = Q.removeLatest(currentGame());
    pending = null;
    view = player;
    App.render();
    App.saveGame();
  }

  async function askFinish() {
    if (!await okToLeavePending()) return;
    const game = currentGame();
    const body = h('div', {},
      h('p', {}, Q.isOver(game) ? `${game.players.find((p) => p.turns.some((t) => t.out)).name} used their last tile and gets +${Q.LAST_TILE}.`
        : `Nobody has used their last tile, so no one gets the +${Q.LAST_TILE} bonus.`),
      h('table', { class: 'round-table' },
        h('thead', {}, h('tr', {}, ['Player', 'Turns', 'Total'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, game.players.map((p) => h('tr', {},
          h('th', { scope: 'row', class: 'name' }, p.name),
          h('td', {}, String(p.turns.length)),
          h('td', {}, String(Q.totals(p).total)))))));
    if (await confirmDialog('End game?', body, 'End game', 'Keep playing')) App.finishGame();
    else App.render();
  }

  /* ---------- screen pieces ---------- */

  /* Newest first, so the latest turn is always in sight. */
  function history(player) {
    const p = currentGame().players[player];
    const mine = pending && pending.player === player ? pending : null;
    const turns = p.turns.map((t, k) => ({ t: mine && mine.index === k ? mine : t, k }));
    if (mine && mine.index === p.turns.length) turns.push({ t: mine, k: mine.index });
    const cell = ({ t, k }) => {
      const active = !!mine && mine.index === k;
      const qwirkles = t.lines.filter((l) => l === Q.QWIRKLE).length;
      return h('li', {}, h('button', {
        type: 'button', class: 'turn-cell' + (active ? ' pending' : ''), 'data-key': `turn-${k}`,
        'aria-label': `Turn ${k + 1}: ${Q.turnPoints(t)} points${qwirkles ? `, ${plural(qwirkles, 'Qwirkle')}` : ''}${active ? ', not submitted' : ''}`,
        onclick: () => (k < p.turns.length ? editTurn(player, k) : null),
      },
      h('span', { class: 'turn-no' }, String(k + 1)),
      h('strong', {}, String(Q.turnPoints(t))),
      h('span', { class: 'turn-mark', 'aria-hidden': 'true' }, '★'.repeat(Math.min(qwirkles, 3)))));
    };
    return h('section', { class: 'turns', 'data-scroll': `qwirkle-${player}-${turns.length}`, 'aria-label': 'Turns' },
      turns.length ? h('ol', { reversed: true }, turns.reverse().map(cell)) : h('p', { class: 'muted' }, 'No turns yet.'));
  }

  function pad() {
    const game = currentGame();
    const d = draft();
    const opening = Q.isOpening(game, d.player, d.index);
    const canGoOut = Q.canGoOut(game, d.player, d.index);
    const sum = d.lines.map(Q.linePoints).concat(d.out ? [Q.LAST_TILE] : []);
    let entry = 'Tap the length of each line you made';
    if (pending) entry = sum.length ? `${sum.length > 1 ? sum.join(' + ') + ' = ' : ''}${Q.turnPoints(d)}` : '0, no points';
    const line = (n) => h('button', {
      type: 'button', class: 'line-key' + (n === Q.QWIRKLE ? ' qwirkle' : ''), 'data-key': 'line-' + n,
      disabled: !Q.canAddLine(d.lines, n, opening), onclick: () => changeLines([...draft().lines, n]),
      'aria-label': n === Q.QWIRKLE ? 'Qwirkle, 12 points' : `Line of ${n}`,
    }, h('strong', {}, String(Q.linePoints(n))), h('span', {}, n === Q.QWIRKLE ? 'Qwirkle!' : n === 1 ? 'first tile' : `${n} in line`));
    const out = h('input', { type: 'checkbox', id: 'out', disabled: !d.lines.length || !canGoOut, onchange: () => setPending({ ...draft(), out: out.checked }) });
    out.checked = d.out;
    return h('section', { class: 'pad', 'aria-label': 'Enter a turn' },
      h('p', { class: 'entry' + (pending ? ' pending' : ''), role: 'status' }, isEdit() ? `Turn ${d.index + 1}: ${entry}` : entry),
      h('div', { class: 'line-keys' }, [1, 2, 3, 4, 5, 6].map(line)),
      h('div', { class: 'pad-row' },
        h('label', { class: 'out' + (out.disabled ? ' off' : '') }, out, `Used last tile (+${Q.LAST_TILE})`),
        d.lines.length
          ? button('Undo line', undoLine, '', { 'data-key': 'undo' })
          : button('Swapped, 0', () => changeLines([]), '', { 'data-key': 'zero' })),
      pending && h('div', { class: 'pad-row' },
        isEdit() && Q.isLatest(game, d.player, d.index) && button('Remove', removeTurn, 'danger-text', { id: 'remove-turn' }),
        button('Cancel', () => setPending(null)),
        button(`Submit ${Q.turnPoints(d)}`, submit, 'primary grow', { id: 'submit' })));
  }

  /* What sits where the pad goes when this player can't enter a turn. */
  function idle(cur) {
    const index = currentGame().players[view].turns.length - 1;
    const last = currentGame().players[view].turns[index];
    const canMark = cur >= 0 && last && last.lines.length > 0;
    return h('section', { class: 'pad idle' },
      h('p', { class: 'muted' }, 'Tap a turn to correct it.'),
      canMark && button(`Used last tile (+${Q.LAST_TILE})`, () => setPending({ player: view, index, lines: last.lines.slice(), out: true }), '', { id: 'mark-out' }),
      cur < 0 ? button('Finish game', askFinish, 'primary', { id: 'finish' })
        : button('Current turn', () => go(cur), 'resume', { id: 'back-current' }));
  }

  const endButton = (cur) => cur >= 0 && Q.latest(currentGame()) && button('End game', askFinish, 'quiet', { id: 'end-game' });

  function render(wide) {
    const game = currentGame();
    const cur = Q.currentIndex(game);
    const n = game.players.length;
    const p = game.players[view];
    const all = game.players.map(Q.totals);
    const turnNo = p.turns.length + (cur === view ? 1 : 0);
    const entry = pending || cur === view ? pad() : idle(cur);

    let status = 'Game over. Check the scores, then finish.';
    if (isEdit()) status = `Correcting turn ${pending.index + 1}.`;
    else if (cur === view) status = `Turn ${turnNo}. ${n > 1 ? 'Your turn.' : ''}`;
    else if (cur >= 0) status = `${game.players[cur].name} is up.`;

    if (!wide) {
      return h('main', { class: 'game card-view', style: colorVars(p.color) },
        h('header', { class: 'card-head' },
          h('div', { class: 'topline' }, App.homeButton(), endButton(cur)),
          h('div', { class: 'who' }, h('h1', { class: 'name' }, p.name), h('span', { class: 'grand' }, String(all[view].total))),
          h('p', { class: 'status' }, status)),
        App.playerChips(game.players, all.map((t) => t.total), view, cur, go),
        history(view),
        h('footer', { class: 'dock' },
          entry,
          !pending && h('div', { class: 'nav' },
            button('‹ Previous', () => go((view + n - 1) % n), '', { 'data-key': 'prev' }),
            button('Next ›', () => go((view + 1) % n), '', { 'data-key': 'next' }))));
    }

    return h('main', { class: 'game sushi-board qwirkle-board' },
      h('header', { class: 'bar' },
        App.homeButton(),
        h('span', { class: 'turn' },
          h('span', { class: 'swatch', style: colorVars(p.color), 'aria-hidden': 'true' }),
          h('strong', { class: 'name' }, p.name),
          h('span', { class: 'muted used' }, status)),
        endButton(cur), App.fullscreenButton()),
      h('div', { class: 'qwirkle-main' },
        h('section', { class: 'standings', 'aria-label': 'Scores' },
          h('div', { class: 'srow shead', 'aria-hidden': 'true' }, ['Player', 'Last', '★', 'Total'].map((t) => h('span', {}, t))),
          game.players.map((q, i) => h('button', {
            type: 'button', class: 'srow' + (i === view ? ' on' : ''), style: colorVars(q.color), 'data-key': 'chip-' + i,
            'aria-current': i === view ? 'true' : null, onclick: () => go(i),
            'aria-label': `${q.name}: last turn ${all[i].last === null ? 'none' : all[i].last}; ${plural(all[i].qwirkles, 'Qwirkle')}; total ${all[i].total}${i === cur ? '; playing now' : ''}`,
          },
          h('span', { class: 'name' }, (i === cur ? '▶ ' : '') + q.name),
          h('span', {}, all[i].last === null ? '–' : String(all[i].last)),
          h('span', {}, String(all[i].qwirkles)),
          h('span', { class: 'grand' }, String(all[i].total))))),
        history(view),
        entry));
  }

  App.games.push({
    id: 'qwirkle',
    name: 'Qwirkle',
    blurb: '2 to 4 players, turn by turn',
    min: Q.MIN,
    max: Q.MAX,
    orderHint: 'The top player goes first. By the rules, that is whoever has the most matching tiles.',
    icon: gameIcon,
    newGame: (profiles) => Q.newGame(profiles),
    isValid: Q.isValid,
    open() { pending = null; view = Math.max(0, Q.currentIndex(currentGame())); },
    render,
    canLeave: okToLeavePending,
    startMessage: (game) => `${game.players[0].name} goes first`,
    summary: (game) => ({
      rows: Q.ranking(game).map(({ player, rank, totals: t }) => ({
        player, rank, total: t.total,
        stats: [['Turns', player.turns.length], ['Qwirkles', t.qwirkles], ['Best turn', t.best], ['Last tile', t.lastTile]],
      })),
    }),
  });
})();
