/* Hearts scoring screens. A hand is entered for the whole table at once. */
(function () {
  'use strict';
  const H = HeartsRules;
  const { h, button, colorVars, toast, confirmDialog } = App;

  let pending = null; // unsubmitted hand: { index, hearts, queen, subtract }

  const currentGame = () => App.state.game;
  const isEdit = () => !!pending && pending.index < currentGame().hands.length;
  const draft = () => pending || { index: currentGame().hands.length, ...H.emptyHand(currentGame().players.length) };

  function gameIcon() {
    const holder = h('span', { class: 'card-icon', 'aria-hidden': 'true' });
    holder.innerHTML = '<svg viewBox="0 0 48 48"><g stroke="#8A8F8C" stroke-width="1.500">' +
      '<rect x="6" y="6" width="24" height="34" rx="4" fill="#FFF" transform="rotate(-9 18 23)"/><rect x="19" y="8" width="24" height="34" rx="4" fill="#FFF" transform="rotate(8 31 25)"/></g>' +
      '<path d="M16 28c-9-6-7-13-3-13 2 0 3 1 4 3 1-2 2-3 4-3" fill="#D7263D"/>' +
      '<path d="M32 34c-11-8-9-16-4-16 2 0 4 2 4 4 1-2 3-4 5-4 5 1 6 8-5 16z" fill="#D7263D"/></svg>';
    return holder;
  }

  /* ---------- actions ---------- */

  function setPending(change) {
    pending = change;
    App.render();
  }

  async function okToLeavePending() {
    if (!pending) return true;
    const ok = await confirmDialog('Discard this hand?', `Hand ${pending.index + 1} has not been submitted.`, 'Discard', 'Keep it', true);
    if (ok) pending = null;
    return !!ok;
  }

  function addHearts(i, count) {
    const d = draft();
    setPending({ ...d, hearts: d.hearts.map((n, k) => (k === i ? n + count : n)) });
  }

  async function editHand(index) {
    if (pending && pending.index === index) return;
    if (!await okToLeavePending()) return;
    const hand = currentGame().hands[index];
    setPending({ index, hearts: hand.hearts.slice(), queen: hand.queen, subtract: hand.subtract });
  }

  function submit() {
    const adding = !isEdit();
    const next = pending && H.setHand(currentGame(), pending.index, pending);
    if (!next) return;
    App.state.game = next;
    pending = null;
    App.render();
    App.saveGame();
    if (adding && H.limitReached(next)) askFinish();
    else toast(adding ? `Hand ${next.hands.length} saved` : 'Saved');
  }

  async function removeHand() {
    if (!await confirmDialog(`Remove hand ${pending.index + 1}?`, 'Its points will be taken off everyone\'s score.', 'Remove', 'Keep it', true)) return;
    App.state.game = H.removeLatest(currentGame());
    pending = null;
    App.render();
    App.saveGame();
  }

  async function askFinish() {
    if (!await okToLeavePending()) return;
    const game = currentGame();
    const rows = H.ranking(game);
    const tied = rows[1].rank === 1;
    const over = rows.filter((r) => r.total >= H.LIMIT).map((r) => r.player.name);
    const body = h('div', {},
      h('p', {}, `${over.length ? `${over.join(', ')} reached ${H.LIMIT}.` : `Nobody has reached ${H.LIMIT} yet.`} Lowest score wins.`),
      tied && h('p', { class: 'warn' }, 'The lowest score is tied. Keep playing to break the tie, or end the game as a shared win.'),
      h('table', { class: 'round-table' },
        h('tbody', {}, rows.map((r) => h('tr', {}, h('th', { scope: 'row', class: 'name' }, r.player.name), h('td', {}, String(r.total)))))));
    if (await confirmDialog('End game?', body, 'End game', 'Keep playing')) App.finishGame();
    else App.render();
  }

  /* ---------- screen pieces ---------- */

  function scoreTable() {
    const game = currentGame();
    const totals = H.totals(game);
    const hands = game.hands.map((hand, k) => ({ hand: pending && pending.index === k ? pending : hand, k }));
    const row = ({ hand, k }) => {
      const active = !!pending && pending.index === k;
      const points = H.isComplete(hand) ? H.handPoints(hand) : hand.hearts.map(() => '…');
      return h('button', {
        type: 'button', class: 'hrow' + (active ? ' pending' : ''), 'data-key': 'hand-' + k, onclick: () => editHand(k),
        'aria-label': `Hand ${k + 1}: ${game.players.map((p, i) => `${p.name} ${points[i]}`).join(', ')}`,
      }, h('span', { class: 'hno' }, String(k + 1)), points.map((n) => h('span', {}, String(n))));
    };
    return h('section', { class: 'hearts-table', style: { '--n': game.players.length }, 'data-scroll': 'hearts-' + game.hands.length, 'aria-label': 'Scores' },
      h('div', { class: 'hrow hhead' }, h('span', { class: 'hno' }, 'Hand'), game.players.map((p, i) =>
        h('div', { class: 'hplayer', style: colorVars(p.color), title: p.name },
          h('span', { class: 'name' }, p.name), h('strong', { class: 'grand' }, String(totals[i]))))),
      hands.length ? hands.reverse().map(row) : h('p', { class: 'muted' }, 'No hands yet.'));
  }

  function entry() {
    const game = currentGame();
    const d = draft();
    const left = H.heartsLeft(d);
    const moon = H.shooter(d);
    let note = left ? `${left} heart${left === 1 ? '' : 's'} left to enter` : 'All hearts entered';
    if (d.queen === null) note += left ? ', and who took Q♠' : '. Who took Q♠?';
    const rows = game.players.map((p, i) => {
      const step = (count, symbol, verb, off) => h('button', {
        type: 'button', class: 'step', 'data-key': `h${i}${count}`, disabled: off, 'aria-label': `${verb} a heart for ${p.name}`,
        onclick: () => addHearts(i, count),
      }, symbol);
      return h('li', { class: 'hentry', style: colorVars(p.color) },
        h('span', { class: 'name' }, p.name),
        step(-1, '−', 'Remove', d.hearts[i] < 1),
        h('output', { 'aria-label': `${p.name} hearts` }, String(d.hearts[i])),
        step(1, '+', 'Add', left < 1),
        button('Rest', () => addHearts(i, left), 'small', { 'data-key': 'rest-' + i, disabled: left < 1, 'aria-label': `Give ${p.name} the remaining hearts` }),
        button('Q♠', () => setPending({ ...d, queen: d.queen === i ? null : i }), 'small' + (d.queen === i ? ' chosen' : ''),
          { 'data-key': 'queen-' + i, 'aria-pressed': String(d.queen === i), 'aria-label': `${p.name} took the queen of spades` }));
    });
    return h('section', { class: 'pad hearts-pad', 'aria-label': 'Enter a hand' },
      moon >= 0
        ? h('div', { class: 'entry pending moon' }, h('span', {}, `${game.players[moon].name} shot the moon!`),
          button(d.subtract ? `They get −${H.ALL}` : `Others get +${H.ALL}`, () => setPending({ ...d, subtract: !d.subtract }), 'small',
            { id: 'moon', 'data-key': 'moon', 'aria-label': 'Change how shooting the moon is scored' }))
        : h('p', { class: 'entry' + (pending ? ' pending' : ''), role: 'status' }, note),
      h('ul', {}, rows),
      h('div', { class: 'pad-row' },
        isEdit() && d.index === game.hands.length - 1 && button('Remove', removeHand, 'danger-text', { id: 'remove-hand' }),
        pending && button('Cancel', () => setPending(null)),
        button(`Submit hand ${d.index + 1}`, submit, 'primary grow', { id: 'submit', disabled: !pending || !H.isComplete(d) })));
  }

  function render(wide) {
    const game = currentGame();
    const d = draft();
    const pass = H.passing(game, d.index);
    const title = isEdit() ? `Correcting hand ${d.index + 1}` : `Hand ${d.index + 1}`;
    const status = `${game.players[H.dealer(game, d.index)].name} deals.${pass ? ` ${pass}.` : ''}`;
    const end = game.hands.length > 0 && button(H.limitReached(game) ? 'Finish game' : 'End game', askFinish,
      H.limitReached(game) ? 'primary' : 'quiet', { id: 'finish' });
    if (!wide) {
      return h('main', { class: 'game card-view hearts-view' },
        h('header', { class: 'hearts-head' },
          h('div', { class: 'topline' }, App.homeButton(), end),
          h('h1', {}, title), h('p', { class: 'muted' }, status)),
        scoreTable(),
        h('footer', { class: 'dock' }, entry()));
    }
    return h('main', { class: 'game sushi-board hearts-board' },
      h('header', { class: 'bar' }, App.homeButton(),
        h('span', { class: 'turn' }, h('strong', { class: 'name' }, title), h('span', { class: 'muted name' }, status)),
        end, App.fullscreenButton()),
      h('div', { class: 'hearts-main' }, scoreTable(), entry()));
  }

  App.games.push({
    id: 'hearts',
    name: 'Hearts',
    blurb: '3 to 6 players, lowest score wins',
    min: H.MIN,
    max: H.MAX,
    orderHint: 'Put players in the order they sit, clockwise. The top player deals first.',
    icon: gameIcon,
    newGame: (profiles) => H.newGame(profiles),
    isValid: H.isValid,
    open() { pending = null; },
    render,
    canLeave: okToLeavePending,
    startMessage: (game) => `${game.players[0].name} deals first`,
    summary: (game) => ({
      note: 'Lowest score wins.',
      rows: H.ranking(game).map(({ player, rank, total, hearts, queens, moons }) => ({
        player, rank, total, stats: [['Hands', game.hands.length], ['Hearts', hearts], ['Q♠ taken', queens], ['Moons shot', moons]],
      })),
    }),
  });
})();
