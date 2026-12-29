/* Sushi Go! rules (original edition, 2 to 5 players): pure functions, no DOM or storage. */
(function (root) {
  'use strict';

  /* slots: cards used from the hand (a nigiri on wasabi is two cards). each: points per card.
     Maki is entered as the total number of rolls, not cards. Listed in display order, two to a row. */
  const CARDS = [
    { id: 'egg', label: 'Egg nigiri', hint: '1 pt', slots: 1, each: 1 },
    { id: 'eggWasabi', label: 'Egg on wasabi', hint: '3 pts', slots: 2, each: 3 },
    { id: 'salmon', label: 'Salmon nigiri', hint: '2 pts', slots: 1, each: 2 },
    { id: 'salmonWasabi', label: 'Salmon on wasabi', hint: '6 pts', slots: 2, each: 6 },
    { id: 'squid', label: 'Squid nigiri', hint: '3 pts', slots: 1, each: 3 },
    { id: 'squidWasabi', label: 'Squid on wasabi', hint: '9 pts', slots: 2, each: 9 },
    { id: 'tempura', label: 'Tempura', hint: '2 for 5', slots: 1 },
    { id: 'sashimi', label: 'Sashimi', hint: '3 for 10', slots: 1 },
    { id: 'dumpling', label: 'Dumpling', hint: '1 3 6 10 15', slots: 1 },
    { id: 'pudding', label: 'Pudding', hint: 'at the end', slots: 1 },
    { id: 'maki', label: 'Maki rolls', hint: 'Most 6, second 3' },
  ];
  const ROUNDS = 3;
  const MIN = 2;
  const MAX = 5;
  const DUMPLINGS = [0, 1, 3, 6, 10, 15];
  const handSize = (playerCount) => 12 - playerCount; // 10, 9, 8, 7 cards for 2, 3, 4, 5 players

  const emptyRound = () => Object.fromEntries(CARDS.map((c) => [c.id, 0]));
  const newGame = (profiles, random) => ({
    type: 'sushi',
    round: 0,
    finished: false,
    players: YahtzeeRules.shuffle(profiles, random).map((p) => ({
      id: p.id, name: p.name, color: p.color, rounds: Array.from({ length: ROUNDS }, emptyRound),
    })),
  });

  /* Maki cards hold 1 to 3 rolls, so a roll total only gives the fewest cards it could have taken. */
  const cardsUsed = (cards) => CARDS.reduce((n, c) => n + cards[c.id] * (c.slots || 0), Math.ceil(cards.maki / 3));

  /* Points from one kind of card that don't depend on other players. */
  function cardPoints(id, count) {
    if (id === 'tempura') return Math.floor(count / 2) * 5;
    if (id === 'sashimi') return Math.floor(count / 3) * 10;
    if (id === 'dumpling') return DUMPLINGS[Math.min(count, 5)];
    const card = CARDS.find((c) => c.id === id);
    return count * (card.each || 0);
  }

  /* Most rolls: 6. Second: 3. Ties split, dropping remainders; a tie for first means no second place. */
  function makiPoints(counts) {
    const most = Math.max(...counts);
    if (most === 0) return counts.map(() => 0);
    const firsts = counts.filter((n) => n === most).length;
    const second = firsts > 1 ? 0 : Math.max(...counts.filter((n) => n < most), 0);
    const seconds = counts.filter((n) => n === second).length;
    return counts.map((n) => {
      if (n === most) return Math.floor(6 / firsts);
      return second > 0 && n === second ? Math.floor(3 / seconds) : 0;
    });
  }

  /* Most puddings: +6. Fewest: -6, except with two players. Ties split; if all are equal nobody scores. */
  function puddingPoints(counts) {
    const most = Math.max(...counts);
    const fewest = Math.min(...counts);
    if (most === fewest) return counts.map(() => 0);
    const share = (value) => Math.floor(6 / counts.filter((n) => n === value).length);
    return counts.map((n) => {
      if (n === most) return share(most);
      return n === fewest && counts.length > 2 ? -share(fewest) : 0;
    });
  }

  /* Per player: points for each round, maki points for each round, puddings, and total.
     Puddings join the total only once the game is finished. */
  function scores(game) {
    const maki = Array.from({ length: ROUNDS }, (_, r) => makiPoints(game.players.map((p) => p.rounds[r].maki)));
    const puddings = game.players.map((p) => p.rounds.reduce((n, cards) => n + cards.pudding, 0));
    const puddingPts = puddingPoints(puddings);
    return game.players.map((p, i) => {
      const rounds = p.rounds.map((cards, r) => CARDS.reduce((n, c) => n + cardPoints(c.id, cards[c.id]), maki[r][i]));
      return {
        rounds,
        maki: maki.map((points) => points[i]),
        puddings: puddings[i],
        puddingPoints: puddingPts[i],
        total: rounds.reduce((a, b) => a + b, 0) + (game.finished ? puddingPts[i] : 0),
      };
    });
  }

  const canAdd = (game, cards, id) =>
    cardsUsed({ ...cards, [id]: cards[id] + 1 }) <= handSize(game.players.length);

  /* Adds (+1) or removes (-1) one card. Returns a new game, or null if that isn't possible. */
  function adjust(game, player, round, id, delta) {
    const cards = game.players[player].rounds[round];
    if (round > game.round || (delta > 0 ? !canAdd(game, cards, id) : cards[id] < 1)) return null;
    const changed = { ...cards, [id]: cards[id] + delta };
    return {
      ...game,
      players: game.players.map((p, i) => (i !== player ? p
        : { ...p, rounds: p.rounds.map((c, r) => (r === round ? changed : c)) })),
    };
  }

  /* Highest total first; equal totals are separated by puddings, then share a rank. */
  function ranking(game) {
    const all = scores(game);
    const beats = (a, b) => a.score.total - b.score.total || a.score.puddings - b.score.puddings;
    const rows = game.players.map((player, i) => ({ player, score: all[i] })).sort((a, b) => beats(b, a));
    rows.forEach((r) => { r.rank = 1 + rows.filter((x) => beats(x, r) > 0).length; });
    return rows;
  }

  /* Games saved when maki was three separate cards: convert those counts to a roll total. */
  function upgrade(game) {
    const convert = ({ maki1, maki2, maki3, ...cards }) =>
      ('maki' in cards ? cards : { ...cards, maki: maki1 + 2 * maki2 + 3 * maki3 });
    return { ...game, players: game.players.map((p) => ({ ...p, rounds: (p.rounds || []).map(convert) })) };
  }

  function isValid(game) {
    const n = game.players.length;
    return n >= MIN && n <= MAX && Number.isInteger(game.round) && game.round >= 0 && game.round < ROUNDS &&
      game.players.every((p) => Array.isArray(p.rounds) && p.rounds.length === ROUNDS && p.rounds.every((cards) =>
        cards && CARDS.every((c) => Number.isInteger(cards[c.id]) && cards[c.id] >= 0) && cardsUsed(cards) <= handSize(n)));
  }

  root.SushiRules = {
    CARDS, ROUNDS, MIN, MAX, handSize, newGame, cardsUsed, cardPoints, makiPoints, puddingPoints,
    scores, canAdd, adjust, ranking, upgrade, isValid,
  };
})(window);
