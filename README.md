# Yahtzee Scorecard

A scorecard for playing Yahtzee with real dice. It runs in any phone browser, can be installed to the
home screen, and works offline. Turn the phone sideways (or mirror it to a TV) to see every player at once.

Plain HTML, CSS and JavaScript: nothing to install or build.

## Run
Open `index.html`, or serve the folder to include offline support:

    python -m http.server 8000

then visit http://localhost:8000.

## Test
Open `tests.html`. The heading shows whether the rule tests passed.

## Put it on a phone
Installing needs an HTTPS address. Any static host works; with GitHub Pages:

1. Push this folder to a GitHub repository.
2. In Settings > Pages, deploy from the main branch, root folder.
3. Open the address on the phone, then **Add to Home Screen** (iPhone: Share menu in Safari; Android: Chrome menu).

Players and the current game are stored only on the phone that is keeping score. Updates to the site
show up the second time the app is opened.

## Scoring notes
- +35 when the upper section reaches 63.
- +100 for each extra Yahtzee once 50 is scored in the Yahtzee box: tick "Extra Yahtzee this turn" when
  choosing that turn's score.
- The app doesn't see the dice, so players apply the joker placement rule themselves.
- "Clear box" undoes a score put in the wrong category and gives that player the turn back.
