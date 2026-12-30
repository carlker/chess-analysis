# Chess Analysis

Game Analysis: shows your latest chess.com games and reviews them with Stockfish. Everything runs on your own device, and reviews are saved in the browser.

The Train tab has rated puzzles, puzzles by category and Puzzle Thrill, and puzzles from your own games: the mistakes in your reviewed games, and every position where you had a mate in one (found with the chess rules alone, so those games need no review).

The Train tab also has openings: an explorer with the most common moves at three levels, and 48 lines for White and Black to learn move by move and then play from memory.

The Stats tab adds up all your chess.com games (rating, results, openings, opponents, habits), every grade from the games you have reviewed, and your training. Finished months are kept in the browser, so they are fetched only once.

Live at https://carlker.github.io/chess-analysis/

## Run it

The page has to be served by a web server, because it loads the engine and the opening data from separate files:

    python3 -m http.server 8000

Then open http://localhost:8000. There is no build step.

## Files

- `index.html`: the whole app (chess rules, review, user interface and storage)
- `stockfish-19-lite-single.js` and `.wasm`: the engine
- `openings.json`: named openings
- `book.json`: opening book of master games
- `puzzles.json`: about 20,000 puzzles with rating and category
- `explorer.json`: common moves per position, one position per line: hash, then `move,games,White wins %,draws %` with the last three repeated for each level (`0` when nobody played it)
- `lines.json`: the opening lines, each of the learner's moves followed by the reason for it
- `manifest.webmanifest`, `icons/`: name and icon when the app is put on a home screen
- `sync_games.py`: fetches new games from the chess.com API as JSON. The page does not use it.

## Third-party parts

- [Stockfish.js 19](https://github.com/nmrugg/stockfish.js), based on [Stockfish](https://github.com/official-stockfish/Stockfish): GPLv3, see `licenses/stockfish-GPLv3.txt`. Source code is at those links.
- Puzzles: a selection from the [Lichess puzzle database](https://database.lichess.org) (CC0)
- Common opening moves: counted from the [Lichess database](https://database.lichess.org) (CC0)
- Openings: chess-opening-info (ISC)
- Opening lines and their texts: written for this app and checked with Stockfish
- Opening book: gm2001
- Pieces and sounds: made for this app; the pieces are SVG in `index.html`, the sounds are built in the browser
