/* Hearts rules (3 to 6 players, lowest score wins): pure functions, no DOM or storage. */
(function (root) {
  'use strict';
  const MIN = 3;
  const MAX = 6;
  const HEARTS = 13;
  const QUEEN = 13;
  const ALL = HEARTS + QUEEN;
  const LIMIT = 100; // the game ends once someone reaches this

  /* A hand is { hearts: [count per player], queen: index of who took the queen of spades, subtract }.
     subtract applies when someone shoots the moon: they lose 26 instead of everyone else gaining 26. */
  const emptyHand = (n) => ({ hearts: Array(n).fill(0), queen: null, subtract: false });
  /* Players keep the order given: it is the order they sit and deal in. */
  const newGame = (profiles) => ({
    type: 'hearts',
    finished: false,
    hands: [],
    players: profiles.map((p) => ({ id: p.id, name: p.name, color: p.color })),
  });

  const heartsLeft = (hand) => HEARTS - hand.hearts.reduce((a, b) => a + b, 0);
  const isComplete = (hand) => heartsLeft(hand) === 0 && hand.queen !== null;
  /* Who shot the moon (took all 26 points), or -1. */
  const shooter = (hand) => (hand.queen !== null && hand.hearts[hand.queen] === HEARTS ? hand.queen : -1);

  function handPoints(hand) {
    const moon = shooter(hand);
    return hand.hearts.map((n, i) => {
      if (moon < 0) return n + (i === hand.queen ? QUEEN : 0);
      if (hand.subtract) return i === moon ? -ALL : 0;
      return i === moon ? 0 : ALL;
    });
  }

  const totals = (game) => game.hands.map(handPoints)
    .reduce((sum, points) => sum.map((n, i) => n + points[i]), game.players.map(() => 0));

  const isValidHand = (hand, n) => !!hand && Array.isArray(hand.hearts) && hand.hearts.length === n &&
    hand.hearts.every((c) => Number.isInteger(c) && c >= 0 && c <= HEARTS) &&
    Number.isInteger(hand.queen) && hand.queen >= 0 && hand.queen < n && heartsLeft(hand) === 0;

  /* Adds a hand (index one past the last) or corrects one. Returns a new game, or null if not allowed. */
  function setHand(game, index, hand) {
    if (index < 0 || index > game.hands.length || !isValidHand(hand, game.players.length)) return null;
    const hands = game.hands.slice();
    hands[index] = { hearts: hand.hearts.slice(), queen: hand.queen, subtract: shooter(hand) >= 0 && !!hand.subtract };
    return { ...game, hands };
  }
  const removeLatest = (game) => (game.hands.length ? { ...game, hands: game.hands.slice(0, -1) } : null);

  const limitReached = (game) => Math.max(...totals(game)) >= LIMIT;
  const dealer = (game, index) => index % game.players.length;
  /* Passing is only standard with four players. */
  const passing = (game, index) => (game.players.length === 4
    ? ['Pass left', 'Pass right', 'Pass across', 'No passing'][index % 4] : null);

  /* Lowest first; equal totals share a rank. */
  function ranking(game) {
    const all = totals(game);
    const rows = game.players.map((player, i) => ({
      player,
      total: all[i],
      hearts: game.hands.reduce((n, hand) => n + hand.hearts[i], 0),
      queens: game.hands.filter((hand) => hand.queen === i).length,
      moons: game.hands.filter((hand) => shooter(hand) === i).length,
    })).sort((a, b) => a.total - b.total);
    rows.forEach((r) => { r.rank = 1 + rows.filter((x) => x.total < r.total).length; });
    return rows;
  }

  const isValid = (game) => game.players.length >= MIN && game.players.length <= MAX && Array.isArray(game.hands) &&
    game.hands.every((hand) => isValidHand(hand, game.players.length));

  root.HeartsRules = {
    MIN, MAX, HEARTS, ALL, LIMIT, emptyHand, newGame, heartsLeft, isComplete, shooter, handPoints, totals,
    setHand, removeLatest, limitReached, dealer, passing, ranking, isValid,
  };
})(window);
