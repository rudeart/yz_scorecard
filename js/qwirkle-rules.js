/* Qwirkle rules (2 to 4 players): pure functions, no DOM or storage. */
(function (root) {
  'use strict';
  const MIN = 2;
  const MAX = 4;
  const QWIRKLE = 6;     // a line of six scores 6 plus a bonus of 6
  const LAST_TILE = 6;   // bonus for using your last tile once the bag is empty, which ends the game
  const MAX_LINES = 7;   // six tiles placed: one shared line plus one crossing line each

  /* A turn is { lines: [lengths], out }. No lines means the player swapped tiles and scored 0. */
  const linePoints = (length) => (length === QWIRKLE ? 12 : length);
  const turnPoints = (turn) => turn.lines.reduce((n, l) => n + linePoints(l), 0) + (turn.out ? LAST_TILE : 0);

  /* Players keep the order given, which is the order they take turns in. */
  const newGame = (profiles) => ({
    type: 'qwirkle',
    finished: false,
    players: profiles.map((p) => ({ id: p.id, name: p.name, color: p.color, turns: [] })),
  });

  const isOver = (game) => game.players.some((p) => p.turns.some((t) => t.out));

  /* Fewest turns goes next; ties go to the earliest in order. -1 once someone has used their last tile. */
  function currentIndex(game) {
    if (isOver(game)) return -1;
    const counts = game.players.map((p) => p.turns.length);
    return counts.indexOf(Math.min(...counts));
  }

  /* The most recent turn in the game as { player, index }, or null before the first turn. */
  function latest(game) {
    const counts = game.players.map((p) => p.turns.length);
    const most = Math.max(...counts);
    return most ? { player: counts.lastIndexOf(most), index: most - 1 } : null;
  }
  const isLatest = (game, player, index) => {
    const l = latest(game);
    return !!l && l.player === player && l.index === index;
  };

  /* Only the tile that opens the game can score a single point: true if nothing was scored before this turn. */
  const isOpening = (game, player, index) => game.players.every((p, i) =>
    p.turns.every((t, k) => k > index || (k === index && i >= player) || t.lines.length === 0));

  const canAddLine = (lines, length, opening) => {
    if (length === 1) return opening && lines.length === 0;
    return length >= 2 && length <= QWIRKLE && lines.length < MAX_LINES && !lines.includes(1);
  };

  /* The last-tile bonus can go on a player's new or most recent turn, as long as nobody else has it. */
  const canGoOut = (game, player, index) => index >= game.players[player].turns.length - 1 &&
    game.players.every((p, i) => p.turns.every((t, k) => !t.out || (i === player && k === index)));

  /* Adds a turn (index one past the player's last) or corrects one. Returns a new game, or null if not allowed. */
  function setTurn(game, player, index, turn) {
    const turns = game.players[player].turns;
    const adding = index === turns.length;
    if (index > turns.length || (adding && player !== currentIndex(game))) return null;
    const opening = isOpening(game, player, index);
    if (!turn.lines.every((l, i) => canAddLine(turn.lines.slice(0, i), l, opening))) return null;
    if (turn.out && (!turn.lines.length || !canGoOut(game, player, index))) return null;
    const next = turns.slice();
    next[index] = { lines: turn.lines.slice(), out: !!turn.out };
    return withTurns(game, player, next);
  }

  function removeLatest(game) {
    const l = latest(game);
    return l ? withTurns(game, l.player, game.players[l.player].turns.slice(0, -1)) : null;
  }

  const withTurns = (game, player, turns) =>
    ({ ...game, players: game.players.map((p, i) => (i === player ? { ...p, turns } : p)) });

  function totals(p) {
    const points = p.turns.map(turnPoints);
    return {
      total: points.reduce((a, b) => a + b, 0),
      best: Math.max(0, ...points),
      last: points.length ? points[points.length - 1] : null,
      qwirkles: p.turns.reduce((n, t) => n + t.lines.filter((l) => l === QWIRKLE).length, 0),
      lastTile: p.turns.some((t) => t.out) ? LAST_TILE : 0,
    };
  }

  /* Highest first; equal totals share a rank. */
  function ranking(game) {
    const rows = game.players.map((player) => ({ player, totals: totals(player) }))
      .sort((a, b) => b.totals.total - a.totals.total);
    rows.forEach((r) => { r.rank = 1 + rows.filter((x) => x.totals.total > r.totals.total).length; });
    return rows;
  }

  const isValid = (game) => game.players.length >= MIN && game.players.length <= MAX &&
    game.players.every((p) => Array.isArray(p.turns) && p.turns.every((t) => t && Array.isArray(t.lines) &&
      t.lines.length <= MAX_LINES && t.lines.every((l) => Number.isInteger(l) && l >= 1 && l <= QWIRKLE)));

  root.QwirkleRules = {
    MIN, MAX, QWIRKLE, LAST_TILE, linePoints, turnPoints, newGame, isOver, currentIndex, latest, isLatest, isOpening,
    canGoOut, canAddLine, setTurn, removeLatest, totals, ranking, isValid,
  };
})(window);
