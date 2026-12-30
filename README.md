# Scorecard

Keeps score for board and dice games played with the real pieces. It runs in any phone browser, can be
installed to the home screen, and works offline. Turn the phone sideways (or mirror it to a TV) to see
everyone's scores at once.

Games: **Yahtzee**, **Sushi Go!**, **Qwirkle** and **Hearts**

Each player's wins and losses per game are kept with their profile; open Edit next to a player to see them.
First place counts as a win, even when shared. Solo games are not counted.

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

## Yahtzee scoring
- +35 when the upper section reaches 63.
- +100 for each extra Yahtzee once 50 is scored in the Yahtzee box: tick "Extra Yahtzee this turn" when
  choosing that turn's score.
- The app doesn't see the dice, so players apply the joker placement rule themselves.
- "Clear box" undoes a score put in the wrong category and gives that player the turn back.

## Sushi Go! scoring
Original edition, 2 to 5 players, 3 rounds. At the end of each round, tap + and − to enter each player's cards.
- Enter a nigiri placed on wasabi as the "on wasabi" card. It counts as two cards from the hand.
- Leave out chopsticks and unused wasabi; they score nothing.
- Enter maki as the total number of rolls shown on a player's maki cards, not the number of cards. The card
  count then shows a +, because the same rolls can come from fewer or more cards.
- Maki compares everyone's rolls, so points settle once all players are entered. Most gets 6, second gets 3,
  ties split, and a tie for most means no second place.
- Puddings are scored at the end: most +6, fewest −6 (no penalty with two players), ties split.
- Equal totals are decided by most puddings.
- Earlier rounds can be reopened and corrected with the round buttons.

## Qwirkle scoring
2 to 4 players, turn by turn. You set the playing order before the game starts. Tap the length of every line the turn made or added to; the app adds them up.
- A line of six is a Qwirkle and scores 12.
- "Swapped, 0" records a turn spent trading tiles.
- Tick "Used last tile" for the player who goes out once the bag is empty: +6, and the game ends.
  Forgot to tick it? View that player and tap "Used last tile (+6)" to add it to their most recent turn.
- A single point is only possible for a lone tile that opens the game.
- Tap any earlier turn to correct it. The most recent turn can also be removed.

## Hearts scoring
3 to 6 players; the lowest score wins. Enter each hand for the whole table: how many hearts each player took
and who took the queen of spades (13 points). "Rest" gives a player all the hearts not entered yet.
- All 13 hearts and the queen must be entered before a hand can be submitted.
- Taking everything shoots the moon: everyone else gets +26, or tap that button to give the shooter −26.
- When someone reaches 100 the app offers to end the game. You can play on, for example to break a tie.
- Tap an earlier hand to correct it. The most recent hand can also be removed.

## Adding a game
Add a rules file and a screen file under `js/`, register the game as described at the top of `js/ui.js`, then
list both files in `index.html` and `sw.js`.

## Releasing
Raise the number in `js/version.js` with every release. It is shown on the home screen, and phones only
replace their offline copy reliably when it changes.
