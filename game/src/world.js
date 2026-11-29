// Bridgewright — the world: terrain, demo scenes, challenges and build tools.
// A world is one simulation plus the game layered on top of it: which challenge
// is running, the score, the win banner, the runner ball's motor, the star and
// the flag, and the home positions of the knockdown tower's joints (so the game
// can tell when a joint has been knocked loose).
//
// Demo scenes are the solved state of each challenge: the bridge scene shows
// the truss built and the ball rolling home, the mast scene shows the mast
// touching the star, the knockdown scene throws the balls and lets the tower
// fall, and the sandbox scene is a mixed yard of parts. The player-facing
// challenges reuse the same builders, so what the screenshots show is what
// the player can build.

import {
  BOX_BREAK_STRAIN,
  BRIDGE,
  CHALLENGES,
  CHASM_FLOOR_Y,
  CLIFF_TOP_Y,
  FLAG_X,
  GROUND_SEGS,
  KNOCK_BALLS,
  KNOCK_BALL_R,
  KNOCK_DRIFT_X,
  KNOCK_FALL_Y,
  KNOCK_TOWER,
  KNOCK_WIN_JOINTS,
  MAST,
  RUNNER_RADIUS,
  RUNNER_SPEED,
  SANDBOX,
  STAR,
} from './config.js';
import { createSim, makeCircle, makePoint, makeStick, stepSim } from './physics.js';

/** A fresh world: an empty simulation on the cliff terrain, no challenge yet. */
export function createWorld() {
  return {
    sim: createSim(GROUND_SEGS),
    scene: 'sandbox',
    challenge: 'sandbox',
    score: 0,
    won: false,
    banner: '',
    runner: null,
    runnerRolling: false,
    towerJoints: [],
    ballsThrown: 0,
    steps: 0,
  };
}

/** Wipe every point, stick and circle; the terrain stays. */
export function clearLevel(world) {
  world.sim.points.length = 0;
  world.sim.sticks.length = 0;
  world.sim.circles.length = 0;
  world.runner = null;
  world.runnerRolling = false;
  world.towerJoints = [];
  world.ballsThrown = 0;
  world.score = 0;
  world.won = false;
  world.banner = '';
  world.steps = 0;
}

function addPoint(world, x, y, pinned, group) {
  const p = makePoint(x, y, pinned, group);
  world.sim.points.push(p);
  return p;
}

function addStick(world, a, b, material, opts = {}) {
  const s = makeStick(a, b, material, opts);
  world.sim.sticks.push(s);
  return s;
}

function addBall(world, x, y, r, kind, vx = 0, vy = 0) {
  const c = makeCircle(x, y, r, kind, vx, vy);
  world.sim.circles.push(c);
  return c;
}

/** A square frame: four corners, four edges, two diagonals, forgiving joints. */
function addBoxFrame(world, cx, cy, size, group) {
  const h = size / 2;
  const tl = addPoint(world, cx - h, cy - h, false, group);
  const tr = addPoint(world, cx + h, cy - h, false, group);
  const br = addPoint(world, cx + h, cy + h, false, group);
  const bl = addPoint(world, cx - h, cy + h, false, group);
  const opts = { breakStrain: BOX_BREAK_STRAIN, group };
  addStick(world, tl, tr, 'wood', opts);
  addStick(world, tr, br, 'wood', opts);
  addStick(world, br, bl, 'wood', opts);
  addStick(world, bl, tl, 'wood', opts);
  addStick(world, tl, br, 'wood', opts);
  addStick(world, tr, bl, 'wood', opts);
  return [tl, tr, br, bl];
}

/**
 * A truss tower: two columns of joints joined by rungs and diagonals.
 * `footPinned` anchors the feet; `home` records each joint's start position
 * so the knockdown check can tell how far it has moved. `diagonals` adds the
 * bracing diagonals; without them the frame is a ladder that shears and
 * folds when it is pushed sideways, which is what the knockdown tower wants.
 */
function addTrussTower(world, leftX, rightX, footY, topY, levelH, material, group, footPinned, diagonals = true) {
  const joints = [];
  const levels = [];
  for (let y = footY; y >= topY; y -= levelH) {
    const a = addPoint(world, leftX, y, footPinned && y === footY, group);
    const b = addPoint(world, rightX, y, footPinned && y === footY, group);
    levels.push([a, b]);
    joints.push(a, b);
  }
  for (let i = 0; i < levels.length; i++) {
    const [a, b] = levels[i];
    addStick(world, a, b, material, { group });
    if (i + 1 < levels.length) {
      const [na, nb] = levels[i + 1];
      addStick(world, a, na, material, { group });
      addStick(world, b, nb, material, { group });
      // Alternating diagonals brace the tower without doubling its weight.
      if (diagonals) {
        if (i % 2 === 0) addStick(world, a, nb, material, { group });
        else addStick(world, b, na, material, { group });
      }
    }
  }
  for (const j of joints) {
    j.hx = j.x;
    j.hy = j.y;
  }
  return joints;
}

// ------------------------------------------------------------ demo scenes

/** The bridge: an under-slung truss across the chasm, ends pinned to the cliffs. */
function buildBridge(world) {
  const deckPts = [];
  for (let x = BRIDGE.leftX; x <= BRIDGE.rightX; x += BRIDGE.stepX) {
    const pinned = x === BRIDGE.leftX || x === BRIDGE.rightX;
    deckPts.push(addPoint(world, x, BRIDGE.deckY, pinned, 'bridge'));
  }
  const chordPts = [];
  for (let x = BRIDGE.leftX + BRIDGE.stepX; x < BRIDGE.rightX; x += BRIDGE.stepX) {
    chordPts.push(addPoint(world, x, BRIDGE.chordY, false, 'bridge'));
  }
  for (let i = 0; i + 1 < deckPts.length; i++) {
    addStick(world, deckPts[i], deckPts[i + 1], 'wood', { group: 'bridge' });
  }
  for (let i = 0; i + 1 < chordPts.length; i++) {
    addStick(world, chordPts[i], chordPts[i + 1], 'wood', { group: 'bridge' });
  }
  // Verticals hang below the deck, so nothing stands in the ball's path.
  for (let i = 0; i < chordPts.length; i++) {
    addStick(world, deckPts[i + 1], chordPts[i], 'wood', { group: 'bridge' });
  }
  // Diagonals brace every bay, alternating direction, so the truss holds its
  // shape under the ball instead of sagging into a bowl it rolls back into.
  // They all hang below the deck, so none stands in the ball's path.
  for (let i = 0; i < chordPts.length; i++) {
    if (i % 2 === 0) addStick(world, deckPts[i], chordPts[i], 'wood', { group: 'bridge' });
    else addStick(world, deckPts[i + 2], chordPts[i], 'wood', { group: 'bridge' });
  }
  const runner = addBall(world, 300, CLIFF_TOP_Y - RUNNER_RADIUS, RUNNER_RADIUS, 'ball');
  runner.group = 'bridge';
  world.runner = runner;
  world.runnerRolling = true;
}

/** The mast: two columns from the chasm floor to a peak that touches the star. */
function buildMast(world) {
  const joints = addTrussTower(
    world,
    MAST.leftX,
    MAST.rightX,
    MAST.footY,
    MAST.topY,
    MAST.levelH,
    'wood',
    'mast',
    true,
  );
  const topL = joints[joints.length - 2];
  const topR = joints[joints.length - 1];
  const peak = addPoint(world, (MAST.leftX + MAST.rightX) / 2, MAST.peakY, false, 'mast');
  addStick(world, topL, peak, 'wood', { group: 'mast' });
  addStick(world, topR, peak, 'wood', { group: 'mast' });
  peak.hx = peak.x;
  peak.hy = peak.y;
  // The cap ball rests on the top rung, between the two peak sticks, where
  // it can sit still: balanced on the bare peak point it rolled off and
  // fell to the chasm floor. The peak itself is what touches the star.
  const cap = addBall(world, peak.x, MAST.topY - MAST.ballR, MAST.ballR, 'ball');
  cap.group = 'mast';
}

/** The knockdown tower and its three thrown balls. */
function buildKnockdown(world) {
  // No diagonals: a ladder frame shears and folds when the balls hit it,
  // so the tower comes down instead of soaking up the blows.
  world.towerJoints = addTrussTower(
    world,
    KNOCK_TOWER.leftX,
    KNOCK_TOWER.rightX,
    KNOCK_TOWER.footY,
    KNOCK_TOWER.topY,
    KNOCK_TOWER.levelH,
    'stone',
    'tower',
    false,
    false,
  );
  for (const [x, y, vx, vy] of KNOCK_BALLS) {
    const ball = addBall(world, x, y, KNOCK_BALL_R, 'ball', vx, vy);
    ball.group = 'knock';
  }
  world.ballsThrown = KNOCK_BALLS.length;
}

/** The sandbox yard: a box, a crane with a rope-hung ball, a wheel, a tower. */
function buildSandbox(world) {
  addBoxFrame(world, SANDBOX.boxX, SANDBOX.boxY, SANDBOX.boxSize, 'sandbox');
  const footL = addPoint(world, SANDBOX.craneLeftX, CLIFF_TOP_Y, true, 'sandbox');
  const footR = addPoint(world, SANDBOX.craneRightX, CLIFF_TOP_Y, true, 'sandbox');
  const apex = addPoint(world, SANDBOX.craneApexX, SANDBOX.craneApexY, false, 'sandbox');
  addStick(world, footL, apex, 'wood', { group: 'sandbox' });
  addStick(world, footR, apex, 'wood', { group: 'sandbox' });
  addStick(world, footL, footR, 'wood', { group: 'sandbox' });
  const hung = addBall(world, SANDBOX.craneApexX, SANDBOX.craneApexY + 60, SANDBOX.craneBallR, 'ball');
  hung.group = 'sandbox';
  addStick(world, apex, hungPointOf(world, hung), 'rope', { rope: true, group: 'sandbox' });
  const wheel = addBall(world, SANDBOX.wheelX, CHASM_FLOOR_Y - SANDBOX.wheelR, SANDBOX.wheelR, 'wheel');
  wheel.group = 'sandbox';
  addTrussTower(world, SANDBOX.miniTowerX, SANDBOX.miniTowerX + 68, CLIFF_TOP_Y, CLIFF_TOP_Y - 120, 40, 'stone', 'sandbox', false);
}

// A rope needs a point to hold: the ball's own anchor point, riding with it.
function hungPointOf(world, ball) {
  const p = addPoint(world, ball.x, ball.y, false, 'sandbox');
  // Tie the anchor to the ball by stepping it along in stepWorld.
  ball.anchor = p;
  return p;
}

// ------------------------------------------------------------ challenges

/** Load a scene by name: wipe the level, build its demo, set its challenge. */
export function loadScene(world, name) {
  clearLevel(world);
  world.scene = name;
  world.challenge = name;
  if (name === 'bridge') buildBridge(world);
  else if (name === 'tower') buildMast(world);
  else if (name === 'knockdown') buildKnockdown(world);
  else buildSandbox(world);
}

/** How many joints of the knockdown tower have been knocked loose. */
export function looseJoints(world) {
  let n = 0;
  for (const j of world.towerJoints) {
    if (j.y > KNOCK_FALL_Y || Math.abs(j.x - j.hx) > KNOCK_DRIFT_X) n++;
  }
  return n;
}

/** The mast's closest approach to the star, in pixels. */
function mastReach(world) {
  let best = Infinity;
  for (const p of world.sim.points) {
    if (p.group !== 'mast') continue;
    const d = Math.hypot(p.x - STAR.x, p.y - STAR.y);
    if (d < best) best = d;
  }
  return best;
}

function declareWin(world, text) {
  if (world.won) return;
  world.won = true;
  world.score = CHALLENGES[world.challenge].points;
  world.banner = text;
}

/** One game tick: motor, physics, win checks, and rope-anchor bookkeeping. */
export function stepWorld(world) {
  world.steps++;
  // The runner's motor: shift its previous position so it rolls right.
  if (world.runnerRolling && world.runner) {
    world.runner.px = world.runner.x - RUNNER_SPEED;
  }
  stepSim(world.sim);
  // A rope-hung ball rides on its anchor point: the anchor is the simulated
  // body (the rope holds it), and the ball follows it after the step.
  for (const c of world.sim.circles) {
    if (c.anchor) {
      c.px = c.anchor.px;
      c.py = c.anchor.py;
      c.x = c.anchor.x;
      c.y = c.anchor.y;
    }
  }
  if (world.won) return;
  if (world.challenge === 'bridge' && world.runner) {
    if (world.runner.x > FLAG_X && world.runner.y < CHASM_FLOOR_Y - 40) {
      declareWin(world, `The ball rolled across! +${CHALLENGES.bridge.points}`);
      world.runnerRolling = false; // rest at the flag for the screenshot
    }
  } else if (world.challenge === 'tower') {
    if (mastReach(world) <= STAR.reach) {
      declareWin(world, `You touched the star! +${CHALLENGES.tower.points}`);
    }
  } else if (world.challenge === 'knockdown') {
    const loose = looseJoints(world);
    if (loose >= KNOCK_WIN_JOINTS) {
      declareWin(world, `Tower down — ${loose} joints knocked loose! +${CHALLENGES.knockdown.points}`);
    }
  }
}

/** Run the simulation forward without rendering (demo pre-stepping). */
export function preStep(world, n) {
  for (let i = 0; i < n; i++) stepWorld(world);
}

/** Count the built parts, for the parts readout. */
export function partsCount(world) {
  return world.sim.points.length + world.sim.sticks.length + world.sim.circles.length;
}

// ------------------------------------------------------------ build tools

function nearestPoint(world, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const p of world.sim.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

/** Pin tool: anchor a fresh point where the player clicked. */
export function toolPin(world, x, y) {
  addPoint(world, x, y, true, 'player');
}

/** Beam tool: join two points (creating them where none is near). */
export function toolBeam(world, x0, y0, x1, y1, material) {
  const a = nearestPoint(world, x0, y0, 28) ?? addPoint(world, x0, y0, false, 'player');
  const b = nearestPoint(world, x1, y1, 28) ?? addPoint(world, x1, y1, false, 'player');
  if (a === b) return;
  addStick(world, a, b, material, { group: 'player' });
}

/** Rope tool: same as a beam, but the link only pulls. */
export function toolRope(world, x0, y0, x1, y1) {
  const a = nearestPoint(world, x0, y0, 28) ?? addPoint(world, x0, y0, false, 'player');
  const b = nearestPoint(world, x1, y1, 28) ?? addPoint(world, x1, y1, false, 'player');
  if (a === b) return;
  addStick(world, a, b, 'rope', { rope: true, group: 'player' });
}

/** Ball tool: drop a ball where the player clicked. */
export function toolBall(world, x, y) {
  addBall(world, x, y, 16, 'ball');
}

/** Box tool: drop a square frame where the player clicked. */
export function toolBox(world, x, y) {
  addBoxFrame(world, x, y, 44, 'player');
}

/** Erase tool: remove the nearest point (and its sticks), stick, or circle. */
export function toolErase(world, x, y) {
  const p = nearestPoint(world, x, y, 24);
  if (p && !p.pinned) {
    world.sim.sticks = world.sim.sticks.filter((s) => s.a !== p && s.b !== p);
    world.sim.points = world.sim.points.filter((q) => q !== p);
    return;
  }
  let bestC = null;
  let bestD = 30;
  for (const c of world.sim.circles) {
    const d = Math.hypot(c.x - x, c.y - y) - c.r;
    if (d < bestD) {
      bestC = c;
      bestD = d;
    }
  }
  if (bestC) {
    world.sim.circles = world.sim.circles.filter((c) => c !== bestC);
    if (world.runner === bestC) {
      world.runner = null;
      world.runnerRolling = false;
    }
    return;
  }
  let bestS = null;
  let bestS2 = 24;
  for (const s of world.sim.sticks) {
    const mx = (s.a.x + s.b.x) / 2;
    const my = (s.a.y + s.b.y) / 2;
    const d = Math.hypot(mx - x, my - y);
    if (d < bestS2) {
      bestS = s;
      bestS2 = d;
    }
  }
  if (bestS) world.sim.sticks = world.sim.sticks.filter((s) => s !== bestS);
}

/** Clear tool: wipe everything the player built, keep the demo level. */
export function clearBuilt(world) {
  world.sim.points = world.sim.points.filter((p) => p.group !== 'player');
  world.sim.sticks = world.sim.sticks.filter((s) => s.group !== 'player');
  world.sim.circles = world.sim.circles.filter((c) => c.group !== 'player');
  if (world.runner && world.runner.group === 'player') {
    world.runner = null;
    world.runnerRolling = false;
  }
}
