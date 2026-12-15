# Second Look — a spot-the-difference gallery

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/bg4sgp/best-spot-the-difference-game-20261215-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/bg4sgp/best-spot-the-difference-game-20261215-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

Six paintings hang in a quiet gallery, each in two near-identical versions.
Somewhere between the original and its twin, a handful of details have
quietly changed: a sun has become a moon, a fountain has stopped running, a
market cat has slipped away. Circle every place where the twins disagree —
before your three hearts run out.

## The rooms

1. **Harbor at Dusk** — boats, a lighthouse and one low sun (5 differences)
2. **The Glass Garden** — fountains, topiary and one bold bloom (6)
3. **Night Market** — lanterns, noodles and a market cat (6)
4. **Mountain Cabin** — snow, smoke and a very proud snowman (7)
5. **The Quiet Reef** — a turtle, a treasure chest and rising bubbles (7)
6. **Bakery Street** — baguettes, bunting and pigeons (7)

Every painting is drawn procedurally in code from a single scene graph: the
left panel renders it plain, the right panel renders the same graph with the
room's differences switched on. No images, fonts or sounds are loaded — the
art is canvas vector drawing and every sound effect is synthesized with
WebAudio, so the game plays fully offline.

## How to play

- **Click** either painting where the twins disagree. Found differences are
  ringed in green on both panels, and the counter up top always shows how
  many are found and how many remain.
- A mirrored magnifier ring follows your mouse on both panels at once, so
  you can compare the same spot in both versions.
- **Keyboard:** arrow keys move the ring (Shift for fine steps), Enter
  guesses, `H` asks for a hint, `P` pauses, `R` restarts, `M` mutes.
- Wrong clicks cost a heart, 150 points and five seconds. Three hints per
  room cost 300 points each. Quick successive finds chain into combos worth
  bonus points, and finishing fast with hearts to spare earns up to three
  stars per room. Stars and best scores are saved in `localStorage`, and
  finishing a room unlocks the next door.

## Run it

The game is static files under `game/` with no build step:

```sh
node serve.ts          # then open http://localhost:8080
```

or serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome.

`main.ts` is the hand-in program for the bounty: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library. Dry-run it locally with:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged deterministically with `?shot=play|title|play2|win`
(see `shots.json`), which freezes the clock on an honest mid-game frame.

## Layout

- `game/index.html` — the page and canvas
- `game/src/main.js` — screens, HUD, input, scoring, markers, particles
- `game/src/scenes.js` — the six procedural paintings and their differences
- `game/src/audio.js` — synthesized sound effects
- `screenshots/` — four real renders of the game running
- `main.ts`, `vendor/makefun-game.ts` — the bounty hand-in

<sub>Entered on [make.fun](https://make.fun/?ref=gxfzhvwe&utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
