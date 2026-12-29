/* Yahtzee rules: pure functions, no DOM or storage. */
(function (root) {
  'use strict';

  const CATEGORIES = [
    { id: 'ones', label: 'Ones', section: 'upper', face: 1 },
    { id: 'twos', label: 'Twos', section: 'upper', face: 2 },
    { id: 'threes', label: 'Threes', section: 'upper', face: 3 },
    { id: 'fours', label: 'Fours', section: 'upper', face: 4 },
    { id: 'fives', label: 'Fives', section: 'upper', face: 5 },
    { id: 'sixes', label: 'Sixes', section: 'upper', face: 6 },
    { id: 'threeKind', label: '3 of a kind', section: 'lower', hint: 'Total of all five dice' },
    { id: 'fourKind', label: '4 of a kind', section: 'lower', hint: 'Total of all five dice' },
    { id: 'fullHouse', label: 'Full house', section: 'lower', hint: 'Three of one number, two of another' },
    { id: 'smallStraight', label: 'Sm. straight', section: 'lower', hint: 'Four dice in sequence' },
    { id: 'largeStraight', label: 'Lg. straight', section: 'lower', hint: 'Five dice in sequence' },
    { id: 'yahtzee', label: 'Yahtzee', section: 'lower', hint: 'Five of a kind' },
    { id: 'chance', label: 'Chance', section: 'lower', hint: 'Total of all five dice' },
  ];
  const BONUS_ID = 'yahtzeeBonus';
  const ROUNDS = CATEGORIES.length;
  const UPPER_TARGET = 63;
  const FIXED = { fullHouse: 25, smallStraight: 30, largeStraight: 40, yahtzee: 50 };

  const category = (id) => CATEGORIES.find((c) => c.id === id);
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

  function validScores(id) {
    const cat = category(id);
    if (!cat) return [];
    if (cat.face) return range(0, 5).map((n) => n * cat.face);
    if (FIXED[id]) return [0, FIXED[id]];
    return id === 'chance' ? range(5, 30) : [0, ...range(5, 30)];
  }

  function newPlayer(profile) {
    const scores = {};
    CATEGORIES.forEach((c) => { scores[c.id] = null; });
    return { id: profile.id, name: profile.name, color: profile.color, scores, yahtzeeBonus: 0 };
  }

  function shuffle(list, random = Math.random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  const newGame = (profiles, random) => ({ type: 'yahtzee', players: shuffle(profiles, random).map(newPlayer), finished: false });
  const filledCount = (p) => CATEGORIES.filter((c) => p.scores[c.id] !== null).length;
  const isComplete = (game) => game.players.every((p) => filledCount(p) === ROUNDS);

  /* Fewest filled boxes goes next; ties go to the earliest in order. -1 when the game is complete. */
  function currentIndex(game) {
    if (isComplete(game)) return -1;
    const counts = game.players.map(filledCount);
    return counts.indexOf(Math.min(...counts));
  }

  const round = (game) => Math.min(ROUNDS, Math.min(...game.players.map(filledCount)) + 1);

  function totals(p) {
    const sum = (section) => CATEGORIES.filter((c) => c.section === section)
      .reduce((n, c) => n + (p.scores[c.id] || 0), 0);
    const upper = sum('upper');
    const upperBonus = upper >= UPPER_TARGET ? 35 : 0;
    const lower = sum('lower');
    const yahtzeeBonus = p.yahtzeeBonus * 100;
    return { upper, upperBonus, lower, yahtzeeBonus, total: upper + upperBonus + lower + yahtzeeBonus };
  }

  /* Extra Yahtzees are only possible on turns other than the one that scored the 50. */
  const maxYahtzeeBonus = (p) => (p.scores.yahtzee === 50 ? filledCount(p) - 1 : 0);

  /* change: { player: index, cat, value, addBonus }. value null clears a box.
     Returns a new game, or null if the change is not allowed. */
  function applyChange(game, change) {
    const old = game.players[change.player];
    if (!old) return null;
    const p = { ...old, scores: { ...old.scores } };
    if (change.cat === BONUS_ID) {
      if (!Number.isInteger(change.value) || change.value < 0 || change.value > maxYahtzeeBonus(old)) return null;
      p.yahtzeeBonus = change.value;
    } else {
      if (!category(change.cat)) return null;
      const filling = old.scores[change.cat] === null;
      if (filling && change.player !== currentIndex(game)) return null;
      if (change.value === null ? filling : !validScores(change.cat).includes(change.value)) return null;
      p.scores[change.cat] = change.value;
      if (change.addBonus) {
        if (!filling || old.scores.yahtzee !== 50) return null;
        p.yahtzeeBonus += 1;
      }
      p.yahtzeeBonus = Math.min(p.yahtzeeBonus, maxYahtzeeBonus(p));
    }
    return { ...game, players: game.players.map((x, i) => (i === change.player ? p : x)) };
  }

  /* Highest first; equal totals share a rank (1, 1, 3). */
  function ranking(game) {
    const rows = game.players.map((player) => ({ player, totals: totals(player) }))
      .sort((a, b) => b.totals.total - a.totals.total);
    rows.forEach((r) => { r.rank = 1 + rows.filter((x) => x.totals.total > r.totals.total).length; });
    return rows;
  }

  const isValid = (game) => game.players.every((p) => p.scores && Number.isInteger(p.yahtzeeBonus) &&
    CATEGORIES.every((c) => p.scores[c.id] === null || validScores(c.id).includes(p.scores[c.id])));

  root.YahtzeeRules = {
    CATEGORIES, BONUS_ID, ROUNDS, UPPER_TARGET, category, validScores, newGame, shuffle, filledCount,
    isComplete, currentIndex, round, totals, maxYahtzeeBonus, applyChange, ranking, isValid,
  };
})(window);
