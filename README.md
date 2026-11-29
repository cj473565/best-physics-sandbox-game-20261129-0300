# Bridgewright — a physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/cj473565/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/cj473565/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Bridgewright is a 2D physics sandbox that runs entirely in the browser from
static files — no build step, no libraries, no network. A Verlet engine
simulates points, beams, ropes, balls and boxes; you build structures with
the toolbar, then watch gravity, momentum and your own shaky engineering
decide what happens next.

## Play

Open the game with `node serve.ts` and visit <http://localhost:8080>, or
serve the `game/` directory with any static server and open `index.html`.

- **Pin** — click to anchor a point in place.
- **Beam** — drag between two points to join them with the chosen material.
- **Rope** — drag to hang a rope between two points; ropes pull, never push.
- **Ball** — click to drop a ball. **Box** — click to drop a square frame.
- **Erase** — click a part to remove it. **Clear my parts** wipes your build
  and keeps the demo level.

Materials matter: wood bends before it breaks, steel holds longer, stone is
heavy and snaps under a hard knock. Every stick has a breaking strain — push
a structure past it and the joints give way.

## Challenges

- **Bridge (100 points)** — span the chasm with a truss and roll the red
  ball past the golden flag.
- **Tower (80 points)** — raise a beam mast from the chasm floor until it
  touches the golden star.
- **Knockdown (60 points)** — three balls, one stone tower. Knock at least
  six joints loose.
- **Sandbox** — free play. A box, an A-frame crane with a rope-hung ball, a
  wheel in the chasm, and a small tower waiting to be toppled.

Demo scenes (`?scene=bridge|tower|knockdown|sandbox`) show each challenge
solved, pre-stepped so the screenshot catches the settled state.

## How it works

- `game/src/config.js` — tuning and layout: gravity, materials, terrain,
  challenge definitions, demo geometry.
- `game/src/physics.js` — the Verlet solver: points, sticks, circles, ground
  segments, and the constraint passes that keep them honest.
- `game/src/world.js` — the world: terrain, demo scenes, win checks, and the
  build tools' effects on the simulation.
- `game/src/tools.js` — the toolbar's tools and how the mouse drives them.
- `game/src/render.js` — everything drawn on the canvas.
- `game/src/main.js` — the browser entry: canvas, toolbar, mouse, game loop.
- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with
  `buildDossier` from `vendor/makefun-game.ts`.
- `serve.ts` — a tiny static server for local play-testing on port 8080.

## License

MIT — see `LICENSE`.
