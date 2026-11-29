# Bridgewright — a physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/cj473565/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/cj473565/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Build bridges, raise masts, knock things down. Bridgewright is a 2D
physics sandbox that runs offline in a desktop browser from its own
files: a Verlet physics engine (beams, ropes, boxes, balls, wheels,
pins), a build toolbar, and three challenges with visible results.

## The three challenges

1. **Span the Gap** — build a bridge over the chasm, press Roll, and
   the ball rolls across it to the flag. Beams bend and snap when they
   are strained past their material's limit; a truss holds, a single
   plank does not.
2. **Reach the Star** — build a beam mast high enough to touch the
   golden star. Pins anchor to the world, ropes only pull, stone is heavy.
3. **Knockdown** — three balls, one truss tower. Knock at least six
   joints loose.

## Tools

Beam, Box, Ball, Wheel, Rope, Pin, Grab, Eraser (keys 1–8). Drag a
beam between two points and it snaps to nearby parts. Space pauses,
C clears your parts, R resets the challenge. Gravity and wind are
adjustable from the footer.

## Files

- `game/index.html` — the page: header, challenge tabs, toolbar, canvas
- `game/src/config.js` — world size, ground, materials, challenges
- `game/src/physics.js` — the Verlet engine: points, sticks, circles, breaking
- `game/src/world.js` — the scene: tower, runner, challenges, win checks
- `game/src/tools.js` — mouse and keyboard tools
- `game/src/render.js` — canvas drawing: sky, cliffs, stressed beams, effects
- `game/src/main.js` — the loop, the DOM wiring, the demo scenes
- `main.ts` — hands the game in: copies game/ and screenshots/ and
  writes dossier.json with the vendored make.fun library
- `serve.ts` — `node serve.ts`, then open http://localhost:8080
- `screenshots/` — four real renders of the game's own code

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=t7rcrdnd&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
