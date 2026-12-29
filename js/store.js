/* Saves profiles and the active game on this device. */
(function (root) {
  'use strict';
  const PROFILES = 'yz.profiles.v1';
  const GAME = 'yz.game.v1';
  const HEX = /^#[0-9A-F]{6}$/;

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  /* Returns false if the browser refuses to save (private mode, storage full). */
  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) { return false; }
  }

  const validIdentity = (p) => p && p.id && typeof p.name === 'string' && HEX.test(p.color);

  root.Store = {
    loadProfiles() {
      const list = read(PROFILES);
      return Array.isArray(list) ? list.filter(validIdentity) : [];
    },
    saveProfiles: (list) => write(PROFILES, list),
    /* Checks only what every game shares; each game module validates its own scores. */
    loadGame() {
      const g = read(GAME);
      if (!g || !Array.isArray(g.players) || !g.players.length || !g.players.every(validIdentity)) return null;
      return { type: 'yahtzee', ...g }; // games saved before Sushi Go was added have no type
    },
    saveGame: (game) => write(GAME, game),
  };
})(window);
