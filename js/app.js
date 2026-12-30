/* App shell: players, choosing a game, the final summary, and switching between screens. */
(function () {
  'use strict';
  const { h, button, colorVars, toast, openDialog, confirmDialog, games } = App;
  const app = document.getElementById('app');
  /* The width floor stops a phone's on-screen keyboard from triggering landscape. */
  const landscape = matchMedia('(orientation: landscape) and (min-width: 560px)');

  const moduleFor = (game) => games.find((g) => g.id === game.type);

  function loadGame() {
    const saved = Store.loadGame();
    const mod = saved && moduleFor(saved);
    if (!mod) return null;
    const game = mod.upgrade ? mod.upgrade(saved) : saved;
    return mod.isValid(game) ? game : null;
  }

  const state = App.state = {
    screen: 'home',
    profiles: Store.loadProfiles(),
    selected: new Set(),
    game: loadGame(),
  };

  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const warnIfUnsaved = (ok) => { if (!ok) toast('This browser is not saving data. Progress will be lost on close.'); };
  const saveProfiles = () => warnIfUnsaved(Store.saveProfiles(state.profiles));
  App.saveGame = () => warnIfUnsaved(Store.saveGame(state.game));

  /* ---------- wins and losses ---------- */

  /* Kept on the profile as record: { gameId: { wins, losses } }, so it goes when the player is deleted. */
  function recordFor(profile, gameId) {
    const saved = (profile.record || {})[gameId] || {};
    return { wins: saved.wins || 0, losses: saved.losses || 0 };
  }

  /* First place is a win, shared or not; any other place is a loss. Solo games are not counted. */
  function recordResult(game) {
    const { rows } = moduleFor(game).summary(game);
    if (rows.length < 2) return;
    rows.forEach(({ player, rank }) => {
      const profile = state.profiles.find((p) => p.id === player.id);
      if (!profile) return; // deleted during the game
      const { wins, losses } = recordFor(profile, game.type);
      profile.record = { ...profile.record, [game.type]: rank === 1 ? { wins: wins + 1, losses } : { wins, losses: losses + 1 } };
    });
    saveProfiles();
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
        h('h1', {}, 'Scorecard'),
        h('p', { class: 'muted' }, profiles.length ? 'Who is playing?' : 'Create a player to get started.'),
        h('div', { class: 'home-actions' },
          game && button(`Resume ${moduleFor(game).name}`, openGame, 'resume', { id: 'resume' }),
          button('Pick Game', chooseGame, 'primary big',
            { disabled: !count, id: 'play' }),
          h('p', { class: 'version muted' }, `Version ${APP_VERSION}`))),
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
        existing && h('section', { class: 'record' }, h('h3', {}, 'Wins and losses'),
          h('dl', {}, games.map((g) => {
            const { wins, losses } = recordFor(existing, g.id);
            return h('div', { 'data-record': g.id }, h('dt', {}, g.name), h('dd', {}, `${wins} won, ${losses} lost`));
          }))),
        h('div', { class: 'actions' },
          existing && button('Delete', () => close('delete'), 'danger-text'),
          button('Cancel', () => close()),
          h('button', { type: 'submit', class: 'btn primary' }, 'Save player')))];
    });

    if (!result) return;
    if (result === 'delete') {
      if (!await confirmDialog(`Delete ${existing.name}?`, 'This removes the player profile, including wins and losses. A game in progress is not affected.', 'Delete', 'Cancel', true)) return;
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

  /* ---------- starting and leaving a game ---------- */

  async function chooseGame() {
    const count = state.selected.size;
    const mod = await openDialog('Choose a game', 'choose', (close) => [
      h('h2', {}, 'Choose a game'),
      h('ul', { class: 'game-list' }, games.map((g) => {
        const fits = count >= g.min && count <= g.max;
        return h('li', {}, h('button', {
          type: 'button', class: 'game-option', 'data-game': g.id, disabled: !fits, onclick: () => close(g),
        },
        h('span', { class: 'game-icon', 'aria-hidden': 'true' }, g.icon()),
        h('span', { class: 'game-name' }, g.name),
        h('span', { class: 'muted' }, fits ? g.blurb : `Needs ${g.min} to ${g.max} players. You picked ${count}.`)));
      })),
      h('div', { class: 'actions' }, button('Cancel', () => close())),
    ]);
    if (!mod) return;
    if (state.game && !await confirmDialog('Start a new game?', `The ${moduleFor(state.game).name} game in progress will be lost.`, 'Start new game', 'Cancel', true)) return;
    let players = state.profiles.filter((p) => state.selected.has(p.id));
    if (mod.orderHint) players = await arrangePlayers(mod, players);
    if (!players) return;
    state.game = mod.newGame(players);
    App.saveGame();
    openGame();
    if (mod.startMessage) toast(mod.startMessage(state.game));
  }

  /* Lets the user set the playing order. Starts shuffled. Resolves with the ordered profiles, or undefined. */
  function arrangePlayers(mod, players) {
    let order = YahtzeeRules.shuffle(players);
    return openDialog('Player order', 'arrange', (close) => {
      const list = h('ol');
      const draw = (focus) => {
        list.replaceChildren(...order.map((p, i) => {
          const move = (by, symbol, word) => h('button', {
            type: 'button', class: 'step', disabled: !order[i + by], 'data-move': p.id + by, 'aria-label': `Move ${p.name} ${word}`,
            onclick: () => { [order[i], order[i + by]] = [order[i + by], order[i]]; draw(p.id + by); },
          }, symbol);
          return h('li', { style: colorVars(p.color) }, h('span', { class: 'rank' }, String(i + 1)), h('span', { class: 'name' }, p.name),
            move(-1, '↑', 'up'), move(1, '↓', 'down'));
        }));
        const again = focus && list.querySelector(`[data-move="${focus}"]`);
        if (again) again.focus();
      };
      draw();
      return [
        h('div', { class: 'arrange-info' }, h('h2', {}, `${mod.name} player order`), h('p', { class: 'muted' }, mod.orderHint)),
        list,
        h('div', { class: 'actions' },
          button('Shuffle', () => { order = YahtzeeRules.shuffle(order); draw(); }, 'left', { id: 'shuffle' }),
          button('Cancel', () => close()),
          button('Start', () => close(order), 'primary', { id: 'start' })),
      ];
    });
  }

  function openGame() {
    state.screen = 'game';
    moduleFor(state.game).open();
    keepAwake();
    render();
    window.scrollTo(0, 0);
  }

  App.homeButton = () => button('Home', async () => {
    if (await moduleFor(state.game).canLeave()) state.screen = 'home';
    render();
  }, 'quiet', { id: 'home' });

  App.finishGame = () => {
    state.game = { ...state.game, finished: true };
    App.saveGame();
    recordResult(state.game);
    state.screen = 'summary';
    render();
    window.scrollTo(0, 0);
  };

  /* ---------- summary ---------- */

  function renderSummary() {
    const { rows, note } = moduleFor(state.game).summary(state.game);
    const winners = rows.filter((r) => r.rank === 1).map((r) => r.player.name);
    let title = `${winners[0]} wins!`;
    if (rows.length === 1) title = 'Game complete';
    else if (winners.length > 1) title = `${winners.slice(0, -1).join(', ')} and ${winners[winners.length - 1]} tie!`;
    return h('main', { class: 'summary', style: { '--n': rows.length } },
      h('section', { class: 'summary-side' },
        h('p', { class: 'muted' }, `${moduleFor(state.game).name} final scores`),
        h('h1', {}, title),
        note && h('p', {}, note),
        button('Return home', () => {
          state.game = null;
          Store.saveGame(null);
          state.screen = 'home';
          render();
        }, 'primary big', { id: 'return-home' })),
      h('ol', { class: 'results' }, rows.map(({ player, rank, total, stats }) =>
        h('li', { class: rank === 1 ? 'win' : '', style: colorVars(player.color) },
          h('span', { class: 'rank' }, String(rank)),
          h('span', { class: 'name' }, player.name),
          h('dl', {}, stats.map(([label, value]) => h('div', {}, h('dt', {}, label), h('dd', {}, String(value))))),
          h('span', { class: 'grand' }, String(total))))));
  }

  /* ---------- shell ---------- */

  function render() {
    App.hideToast(); // any message about the previous screen is stale
    const active = document.activeElement;
    const key = active && active.dataset && active.dataset.key;
    const chips = app.querySelector('.chips');
    const chipScroll = chips ? chips.scrollLeft : 0;
    const scroller = app.querySelector('[data-scroll]');
    const scrollTop = scroller ? scroller.scrollTop : 0;
    let view;
    if (state.screen === 'game') view = moduleFor(state.game).render(landscape.matches);
    else if (state.screen === 'summary') view = renderSummary();
    else view = renderHome();
    app.replaceChildren(view);
    /* data-scroll names the content: the position is kept only while the same content is redrawn. */
    const newScroller = app.querySelector('[data-scroll]');
    if (scroller && newScroller && scroller.dataset.scroll === newScroller.dataset.scroll) newScroller.scrollTop = scrollTop;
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
  App.render = render;

  /* Best effort: unsupported or refused requests are fine to ignore. */
  let wakeLock = null;
  async function keepAwake() {
    if (state.screen !== 'game' || !navigator.wakeLock || (wakeLock && !wakeLock.released)) return;
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* ignored */ }
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
  document.addEventListener('fullscreenchange', render);
  landscape.addEventListener('change', render);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* app still works online */ });
  }

  if (state.game && state.game.finished) state.screen = 'summary';
  render();
})();
