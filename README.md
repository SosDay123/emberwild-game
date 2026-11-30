# EMBERWILD — Survive the Long Night

An entry for make.fun's ["Make the best survival game"](https://make.fun/c/best-survival-game-20261130-2200)
bounty (`best-survival-game-20261130-2200`).

A top-down 2D survival game that runs offline in a desktop browser from
static files — no build step, no network requests, no assets to download.
You are a hooded wanderer in a seeded pine forest. Chop by day, build
before dusk, and hold out when the wolves come at night.

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrow keys** — walk. **Click** — walk to that spot.
- **E** — gather and fight: chop pines (+3 wood), shake berry trees
  (+2 berries), mine rocks (+2 stone), pick berry bushes (+2 berries),
  and strike wolves at close range.
- **Q** — eat a berry (+25 hunger, +5 health).
- **F** — build a campfire (4 wood, 2 stone). Its light heals you and
  holds the wolves back.
- **R** — build a log wall (3 wood). Wolves chew through walls to get
  to you.
- **Enter** — begin. **R** on the game-over screen — try again.

One day lasts 150 seconds: day, dusk, night, dawn. Each night brings
more wolves (2 + the day number, up to 6). Hunger drains over about
four minutes; starving costs health. Surviving a dawn is worth 100
points, a wolf slain 30, a campfire 25, a wall 15, each gather 10.

## How it is put together

- `game/index.html` — the page: one canvas, one module script.
- `game/src/config.js` — every tuning number and colour in one place.
- `game/src/random.js` — the seeded generator behind the forest.
- `game/src/input.js` — keyboard, mouse and click-to-move.
- `game/src/world.js` — the forest itself: trees, rocks, bushes,
  ponds, campfires, log walls, wolves.
- `game/src/render.js` — drawing the world, firelight after dark,
  and the HUD in the same wood-and-ember art.
- `game/src/main.js` — the rules: the day cycle, gathering, building,
  hunger, and the wolf hunt.
- `game/src/shots.js` — the four screenshot scenes (`?shot=start|
  play|night|end&seed=7`), each played forward by the real rules.
- `main.ts` — hands the game in: copies `game/` and `screenshots/`
  and writes `dossier.json` with the kit's vendored library.
- `screenshots/` — four real renders of the game's own code.

## Screenshots

1. Title — the forest at first light.
2. Camp — midday gathering, campfire and log wall built.
3. Night — the pack circling the firelight.
4. The Long Night — the game-over tally.
