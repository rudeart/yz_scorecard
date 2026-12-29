/* Sushi Go! scoring screens. */
(function () {
  'use strict';
  const S = SushiRules;
  const { h, button, colorVars, confirmDialog } = App;

  let player = 0; // whose cards are shown
  let round = 0;  // which round is shown; earlier rounds can be reopened to correct them

  const currentGame = () => App.state.game;

  /* ---------- card icons: fixed drawings on a 48 x 48 grid ---------- */

  const roll = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#22332B"/><circle cx="${x}" cy="${y}" r="${r * 0.76}" fill="#FFF"/><circle cx="${x}" cy="${y}" r="${r * 0.36}" fill="#F0703F"/>`;
  const RICE = '<rect x="7" y="23" width="34" height="16" rx="8" fill="#FFF" stroke="#B9B09B" stroke-width="1.5"/>';
  const TOP = 'd="M4 28C5 14 15 10 24 10s19 4 20 18c-8-4-32-4-40 0z"';
  const NIGIRI = {
    egg: `${RICE}<path ${TOP} fill="#F9C933" stroke="#B98A10" stroke-width="1.5"/><rect x="19.500" y="10" width="9" height="29" fill="#22332B"/>`,
    salmon: `${RICE}<path ${TOP} fill="#F4794A" stroke="#B94C22" stroke-width="1.5"/><path d="M14 13l-3 11M22 11l-2 13M30 11l0 13M37 14l2 10" stroke="#FFD9C7" stroke-width="2.200" stroke-linecap="round"/>`,
    squid: `${RICE}<path ${TOP} fill="#F6ECF6" stroke="#8D6A94" stroke-width="1.500"/><path d="M13 15l8 8M21 12l10 11M30 12l9 10M35 14l-8 9M26 11l-11 12" stroke="#C3A3C9" stroke-width="1.400"/>`,
  };
  const WASABI = '<path d="M27 43c-1-6 3-7 4-10 2-5 5-5 6 0 1 3 7 4 7 10 0 3-17 3-17 0z" fill="#8CC63E" stroke="#4B7A17" stroke-width="1.500"/>';
  /* Shrimp tempura: a fan tail, and batter built from overlapping lumps [x, y, radius]. */
  const BATTER = [[29, 20, 4], [25, 20, 4.2], [28, 25, 4], [21, 24, 5.5], [17, 24, 3.6], [24, 30, 4.4], [16, 30, 6.5],
    [10, 30, 3.8], [20, 36, 4.6], [9, 36, 4.6], [13, 37, 6], [15, 42, 3.6], [8, 41, 3]];
  const lumps = (color, extra) => `<g fill="${color}">${BATTER.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + extra}"/>`).join('')}</g>`;
  const TEMPURA = '<g fill="#EE5533" stroke="#A32A14" stroke-width="1.4" stroke-linejoin="round"><path d="M30 18C29 10 32 4 38 2c4 5 2 12-5 17z"/><path d="M31 19c4-7 10-9 15-7 0 6-6 11-14 10z"/></g>' +
    '<path d="M32 16l4-9M34 19l8-4" stroke="#FFC2AE" stroke-width="1.4" stroke-linecap="round"/>' +
    lumps('#9A5B12', 1.4) + lumps('#F2B544', 0) +
    '<path d="M27 21l-2 2M21 22l-3 2M23 28l-3 2M16 28l-3 3M19 34l-2 2M12 35l-3 2M14 40l-2 1" stroke="#FFE7AE" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M25 25l-1 2M18 31l-1 2M12 32l1 2M20 38l-1 1" stroke="#C97F1E" stroke-width="1.6" stroke-linecap="round"/>';
  const ART = {
    ...NIGIRI,
    eggWasabi: NIGIRI.egg + WASABI,
    salmonWasabi: NIGIRI.salmon + WASABI,
    squidWasabi: NIGIRI.squid + WASABI,
    tempura: TEMPURA,
    sashimi: [6, 16, 26].map((x) => `<path d="M${x} 38l6-26c5-4 11-3 12 1l-6 26c-3 2-9 2-12-1z" fill="#F0607A" stroke="#A92B47" stroke-width="1.500"/><path d="M${x + 5} 33l8-13" stroke="#FFD3DB" stroke-width="2" stroke-linecap="round"/>`).join(''),
    dumpling: '<path d="M4 33C6 17 15 11 24 11s18 6 20 22c-8 6-32 6-40 0z" fill="#F8E6BD" stroke="#A87B34" stroke-width="1.500"/><path d="M10 21c4 1 5 4 5 7M17 15c3 2 4 5 4 9M31 15c-3 2-4 5-4 9M38 21c-4 1-5 4-5 7" fill="none" stroke="#A87B34" stroke-width="1.800" stroke-linecap="round"/>',
    pudding: '<ellipse cx="24" cy="39" rx="20" ry="4" fill="#FFF" stroke="#B9B09B" stroke-width="1.500"/><path d="M14 13h20l5 25c-6 3-24 3-30 0z" fill="#F9D569" stroke="#A87B34" stroke-width="1.500"/><path d="M14 11h20l3 12c-3 4-5-1-8 1s-6 3-9 0-6 2-9-1z" fill="#7B3F1B"/>',
    maki: roll(24, 13.5, 10.5) + roll(12.5, 33, 10.5) + roll(35.5, 33, 10.5),
  };
  const TINT = { egg: '#F6E7B4', salmon: '#CFE6EE', squid: '#D9D3EE', tempura: '#D5E8C8', sashimi: '#CDEBE2', dumpling: '#C9DDF2', pudding: '#F8D3DC', maki: '#F3D9B8' };
  const tint = (id) => TINT[id.replace('Wasabi', '')];

  function icon(id) {
    const holder = h('span', { class: 'card-icon', style: { background: tint(id) }, 'aria-hidden': 'true' });
    holder.innerHTML = `<svg viewBox="0 0 48 48">${ART[id]}</svg>`; // ART is constant, never user text
    return holder;
  }

  /* A whole roll for the full 6 maki points, half a roll for a smaller share, nothing for none. */
  function makiBadge(points) {
    if (!points) return null;
    const full = points === 6;
    const badge = h('span', { class: 'maki-badge ' + (full ? 'full' : 'half'), role: 'img', 'aria-label': `${points} maki points`, title: `${points} maki points` });
    /* Both are the same round size; half a roll leaves the right side as an empty outline, because a bare
       half circle looks squashed this small. The light outline keeps the seaweed visible on dark backgrounds. */
    const disc = (r, fill) => (full ? `<circle cx="24" cy="24" r="${r}" fill="${fill}"/>`
      : `<path d="M24 ${24 - r}a${r} ${r} 0 0 0 0 ${2 * r}z" fill="${fill}"/>`);
    badge.innerHTML = `<svg viewBox="0 0 48 48">${disc(22, '#22332B')}${disc(16, '#FFF')}${disc(8, '#F0703F')}` +
      `<g fill="none" stroke="#9DB0A6" stroke-width="2.5"><circle cx="24" cy="24" r="22"/>${full ? '' : '<path d="M24 2v44"/>'}</g></svg>`;
    return badge;
  }

  const puddingCount = (count) => h('span', { class: 'pudding-count', role: 'img', 'aria-label': plural(count, 'pudding') },
    icon('pudding'), String(count));

  /* ---------- screen ---------- */

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function change(id, delta) {
    const next = S.adjust(currentGame(), player, round, id, delta);
    if (!next) return;
    App.state.game = next;
    App.render();
    App.saveGame();
  }

  function cardTile(card, cards, makiPoints) {
    const count = cards[card.id];
    const points = card.id === 'maki' ? makiPoints : S.cardPoints(card.id, count);
    const step = (delta, symbol, verb, allowed) => h('button', {
      type: 'button', class: 'step', 'data-key': card.id + delta, disabled: !allowed,
      'aria-label': `${verb} ${card.label}`, onclick: () => change(card.id, delta),
    }, symbol);
    return h('li', { class: 'tile' + (count ? ' has' : '') + (card.id === 'maki' ? ' maki' : ''), 'data-card': card.id },
      icon(card.id),
      h('span', { class: 'tile-name' }, card.label),
      h('span', { class: 'tile-sub' }, count && card.id !== 'pudding' ? `= ${points}` : card.hint),
      h('span', { class: 'steps' },
        step(-1, '−', 'Remove', count > 0),
        h('output', { 'aria-label': `${card.label} count` }, String(count)),
        step(1, '+', 'Add', S.canAdd(currentGame(), cards, card.id))));
  }

  function roundTabs(game) {
    return h('div', { class: 'round-tabs', role: 'group', 'aria-label': 'Round' }, h('span', {}, 'Round'),
      Array.from({ length: S.ROUNDS }, (_, r) => h('button', {
        type: 'button', class: r === round ? 'on' : '', 'data-key': 'round-' + r, disabled: r > game.round,
        'aria-label': `Round ${r + 1}`, 'aria-pressed': String(r === round), onclick: () => { round = r; App.render(); },
      }, String(r + 1))));
  }

  function mainButton(game) {
    if (round !== game.round) {
      return button(`Back to round ${game.round + 1}`, () => { round = game.round; App.render(); }, 'resume', { id: 'back-round' });
    }
    const last = game.round === S.ROUNDS - 1;
    return button(last ? 'Finish game' : `Finish round ${game.round + 1}`, finishRound, 'primary', { id: 'finish' });
  }

  function render(wide) {
    const game = currentGame();
    const all = S.scores(game);
    const p = game.players[player];
    const mine = all[player];
    const cards = p.rounds[round];
    const n = game.players.length;
    const go = (to) => { player = to; App.render(); };
    const used = `${S.cardsUsed(cards)}${cards.maki > 1 ? '+' : ''} of ${S.handSize(n)} cards`;
    const tiles = h('ul', { class: 'tiles', 'data-scroll': `sushi-${player}-${round}` },
      S.CARDS.map((c) => cardTile(c, cards, mine.maki[round])));

    if (!wide) {
      return h('main', { class: 'game card-view', style: colorVars(p.color) },
        h('header', { class: 'card-head' },
          h('div', { class: 'topline' }, App.homeButton(), roundTabs(game)),
          h('div', { class: 'who' }, h('h1', { class: 'name' }, p.name), h('span', { class: 'grand' }, String(mine.total))),
          h('p', { class: 'status' }, `${used}. ${plural(mine.rounds[round], 'point')} in round ${round + 1}.`)),
        App.playerChips(game.players, all.map((s) => s.total), player, -1, go, (k) => puddingCount(all[k].puddings)),
        tiles,
        h('footer', { class: 'dock' },
          mainButton(game),
          h('div', { class: 'nav' },
            button('‹ Previous', () => go((player + n - 1) % n), '', { 'data-key': 'prev' }),
            button('Next ›', () => go((player + 1) % n), '', { 'data-key': 'next' }))));
    }

    return h('main', { class: 'game sushi-board', style: { '--n': n } },
      h('header', { class: 'bar' },
        App.homeButton(),
        h('span', { class: 'turn' },
          h('span', { class: 'swatch', style: colorVars(p.color), 'aria-hidden': 'true' }),
          h('strong', { class: 'name' }, p.name),
          h('span', { class: 'muted used' }, used)),
        roundTabs(game), mainButton(game), App.fullscreenButton()),
      h('div', { class: 'sushi-main' },
        h('section', { class: 'standings', 'aria-label': 'Scores' },
          h('div', { class: 'srow shead', 'aria-hidden': 'true' },
            ['Player', 'R1', 'R2', 'R3', icon('pudding'), 'Total'].map((t) => h('span', {}, t))),
          game.players.map((q, i) => h('button', {
            type: 'button', class: 'srow' + (i === player ? ' on' : ''), style: colorVars(q.color), 'data-key': 'chip-' + i,
            'aria-current': i === player ? 'true' : null, onclick: () => go(i),
            'aria-label': `${q.name}: rounds ${all[i].rounds.join(', ')}; ${plural(all[i].puddings, 'pudding')}; total ${all[i].total}`,
          },
          h('span', { class: 'name' }, q.name),
          all[i].rounds.map((points, r) => h('span', { class: r === round ? 'now' : '' }, r <= game.round ? String(points) : '–')),
          h('span', {}, String(all[i].puddings)),
          h('span', { class: 'grand' }, String(all[i].total))))),
        tiles));
  }

  async function finishRound() {
    const game = currentGame();
    const last = game.round === S.ROUNDS - 1;
    const all = S.scores(last ? { ...game, finished: true } : game);
    const missing = game.players.filter((p) => S.cardsUsed(p.rounds[game.round]) === 0).map((p) => p.name);
    const cols = last ? ['Round 3', 'Pudding', 'Total'] : [`Round ${game.round + 1}`, 'Total'];
    const body = h('div', {},
      missing.length > 0 && h('p', { class: 'warn' }, `No cards entered for ${missing.join(', ')}.`),
      h('table', { class: 'round-table' },
        h('thead', {}, h('tr', {}, ['Player', ...cols].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, game.players.map((p, i) => h('tr', {},
          h('th', { scope: 'row' }, h('div', { class: 'who-cell' }, h('span', { class: 'name' }, p.name), makiBadge(all[i].maki[game.round]))),
          h('td', {}, String(all[i].rounds[game.round])),
          last && h('td', {}, String(all[i].puddingPoints)),
          h('td', {}, String(all[i].total)))))));
    const ok = await confirmDialog(last ? 'End game?' : `Finish round ${game.round + 1}?`, body,
      last ? 'End game' : `Start round ${game.round + 2}`, 'Keep editing');
    if (!ok) return;
    if (last) { App.finishGame(); return; }
    App.state.game = { ...game, round: game.round + 1 };
    round = game.round + 1;
    player = 0;
    App.render();
    App.saveGame();
  }

  App.games.push({
    id: 'sushi',
    name: 'Sushi Go!',
    blurb: '2 to 5 players, 3 rounds',
    min: S.MIN,
    max: S.MAX,
    icon: () => icon('maki'),
    newGame: (profiles) => S.newGame(profiles),
    upgrade: S.upgrade,
    isValid: S.isValid,
    open() { player = 0; round = currentGame().round; },
    render,
    canLeave: async () => true, // every tap is already saved
    summary(game) {
      const rows = S.ranking(game).map(({ player: p, rank, score }) => ({
        player: p, rank, total: score.total,
        stats: [...score.rounds.map((points, r) => [`Round ${r + 1}`, points]), [plural(score.puddings, 'pudding'), score.puddingPoints]],
      }));
      const broken = rows[0].total === rows[1].total && rows[1].rank > 1;
      return { rows, note: broken ? 'Tied on points. Most puddings wins.' : null };
    },
  });
})();
