# Chess Analysis

Reviews chess games in the browser with Stockfish.

The `review/` folder holds:

- `core.js`: chess rules, notation and PGN parsing
- `analysis.js`: move classification, accuracy and openings
- `app.js`: user interface
- `fallback.js`: simple built-in engine, used when Stockfish cannot load
- `style.css`: styles
- `sync_games.py`: fetches new games from the chess.com API

The HTML page that loads these files is not in the repository yet.
