# Tetris — Block Lab

A dependency-free browser falling-block game, independently implemented in JavaScript using Shaun LeBron's T3TR0S interactive ClojureScript guide as an architectural reference. This is an unofficial educational clone, not a licensed Tetris product or an exact implementation of the modern Tetris Guideline.

## Run

Open `index.html` directly in Firefox, Chromium, Chrome, or another modern browser. No build or installation is needed. Alternatively, from this directory:

```sh
python3 -m http.server 8000
```

Visit http://localhost:8000. To run the logic tests (Node.js required only for tests):

```sh
node test.js
```

## Controls

| Input | Action |
|---|---|
| Left / right arrows | Move horizontally (hold to repeat) |
| Up or X | Rotate clockwise |
| Z | Rotate counterclockwise |
| Down | Soft drop (hold to repeat) |
| Space | Hard drop and lock |
| C or Shift | Hold (once per active piece) |
| P or Escape | Pause / resume |
| R | Restart |
| Enter | Start / resume when overlay is visible |

On-screen buttons support pointer and touch input. The game automatically pauses when the window loses focus. Sound is optional, generated with Web Audio; no audio files or network calls. Best score is stored in localStorage when the browser permits it.

## Project structure

- `index.html`: semantic markup, playing field, HUD, controls.
- `style.css`: responsive dark interface.
- `engine.js`: coordinate geometry, board, randomizer, state transitions; no DOM dependencies.
- `ui.js`: canvas drawing, keyboard and pointer input, gravity, lock timer, sound and persistence.
- `test.js`: automated Node.js engine tests.

## How the guide informs the implementation

Reference: https://shaunlebron.github.io/t3tr0s-slides/#0 through #20; source repository https://github.com/shaunlebron/t3tr0s-slides (notably slide00, slide05, slide10, slide15 and slide_end). The interactive site did not expose readable slide text to the browsing tool, so the relevant ClojureScript source files were inspected instead. This project uses independently written JavaScript rather than copying the presentation code or assets.

### 1. Representation and rotation

The board is a 20-element array of independent 10-cell rows. Each cell is `null` or a piece identifier. A falling piece is kept separately from the board as `{type, cells, x, y}`. Its four cells are relative coordinates. To compute the occupied locations, add the piece's position to each relative coordinate:

```
absoluteX = x + dx
absoluteY = y + dy
```

Clockwise rotation in screen coordinates (positive y points down) transforms `(dx, dy)` to `(-dy, dx)`. Counterclockwise rotation is `(dy, -dx)`. Four rotations return the original coordinates. The O piece is unchanged; other pieces try a handful of offsets if rotation at the current position collides. These are simple kicks, not official SRS pivot/kick rules.

### 2. Collision and movement

`fits(board, piece)` tests all four cells: x must be in bounds, y must be below the bottom edge, and visible cells must be empty. Negative y is permitted temporarily to rotate near the top. `move` and `rotate` construct candidate pieces and commit only legal candidates. This follows the guide's validate-before-update pattern.

### 3. Gravity, ghost and lock

The browser uses `requestAnimationFrame` with elapsed time to implement level-dependent gravity. Grounded pieces lock after about 480 ms, with a limited number of grounded move/rotate timer resets. A ghost is the lowest legal candidate obtained by repeatedly testing the row below. Hard drop uses that same landing calculation and immediately locks. Soft drop adds one point per manual row; automatic gravity adds none. For top-out, an invalid spawn or a lock with cells above the visible grid ends the game.

### 4. Row removal

After a lock, copy the board, write the four cells, filter out all full rows and prepend the same number of empty rows. This preserves the relative ordering of remaining rows and handles simultaneous clears. Then update score, level, and spawn the next piece.

### 5. State and rendering

```
 keyboard / touch / frame timer
              |
              v
     Game.move / rotate / drop / hold
              |
       validate candidate
              |
       update game state
              |
      lock -> clear -> spawn
              |
              v
    Canvas + HUD + best score
```

Rendering reads the current engine state without writing the ghost into the settled board. The browser UI owns timing; the engine is testable without a browser. The state transitions are synchronous rather than using the guide's ClojureScript async channels.

## Additions and scoring

A shuffled seven-piece bag provides every type once per bag. Three upcoming pieces are shown. Hold is limited to one use before the next lock. Standard line-clear base scores are 100/300/500/800 for 1/2/3/4 lines, multiplied by the current level. Soft and hard drops award 1 and 2 points per row, respectively. Every 10 lines increases the level, reducing the gravity interval from 850 ms by a factor of 0.8 to a minimum of 65 ms. T-spin, combo, back-to-back bonuses, multiplayer and official SRS are not implemented.

## Verification

The engine tests cover geometry, seven-bag distribution, collision, landing, locking, multi-row collapse, scoring, hold, kicks, game over and randomized play invariants. The standalone build is created by embedding the same CSS and scripts into the HTML; it can be shared as a single file.
