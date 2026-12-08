# KILNWORKS vs NORTHLIGHT — The Vault Cup Final

A 5-a-side futsal final in a bright indoor arena, seen side-on in close
broadcast view. KILNWORKS (ember-orange) vs NORTHLIGHT (deep navy + gold),
2 × 20-minute halves, rolling substitutions, accumulated fouls (the 6th foul
gives a 10m penalty), a 4-second restart countdown, and a fly keeper when a
team chases the game.

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts
# then open http://localhost:8080
```

- **WASD / arrows** — move the controlled player (ringed in white)
- **Space** — pass (hold to charge pass power, release to pass toward the
  aim; a charged pass can be played off the boards as a wall pass)
- **X** — shoot (hold to charge shot power, release to shoot toward the aim)
- **Shift** — sprint (drains stamina; a drained player is slower and
  misplaces passes)
- **Q** — switch to the teammate nearest the ball
- **T** — press / tackle (pressing drains stamina and risks a foul)
- **U** — rolling substitution (swaps the most drained outfield player for
  the freshest bench player, without stopping play)
- **P** — proof panel (possession, passing, shots, shot map, subs board)
- **Mouse** — aim passes and shots; click a teammate to pass to them

Query strings: `?shot=cover|press|proof|fulltime&seed=1` renders the four
staged match states used for the screenshots; `?fast=1` runs the clock at
600× for testing the full-time path.

## Build

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` + `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

## Files

`game/src/` splits the game one job per file: `match_clock.js` (clock and
halves), `court.js` (arena, court, goals, crowd), `ball.js` (physics,
elevation, shadow, trail), `player.js` (figures and movement),
`team_ai.js` (positioning, pressing, keeper, fly keeper), `passing.js`
(charge, lanes, wall passes), `shooting.js` (charge, aim, elevation,
overhead kick), `stamina.js` (drain and recovery), `subs.js` (rolling
substitutions), `fouls.js` (accumulated fouls, 10m penalty, 4-second
restarts), `crowd.js` (crowd meter, banners, confetti), `scoreboard.js`
(HUD, stamina strip, controls), `stats.js` (proof panel, shot map),
`audio.js` (synthesised whistle, kick, crowd), `input.js` (keyboard and
mouse), `staged.js` (the four deterministic screenshot states), `main.js`
(boot, loop, wiring).
