// Bridgewright — tuning and layout constants.
// Everything the simulation, the world builder and the renderer agree on lives here,
// so a number is changed in exactly one place.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Verlet integration: gravity added to velocity each step, and how many times the
// constraint solver runs per step.
export const GRAVITY = 0.45;
export const SOLVER_PASSES = 10;
export const AIR_DRAG = 0.999;

// The terrain: two flat cliff tops with a chasm between them. Each entry is a
// ground segment [x1, y1, x2, y2, nx, ny], where (nx, ny) is the outward
// normal — the direction out of the solid, so the solver can tell a body that
// has tunnelled inside the terrain from one resting on top of it.
export const GROUND_SEGS = [
  [0, 620, 420, 620, 0, -1], // left cliff top: solid below, out is up
  [420, 620, 420, 700, 1, 0], // left cliff face: solid left, out is right
  [420, 700, 860, 700, 0, -1], // chasm floor: solid below, out is up
  [860, 700, 860, 620, -1, 0], // right cliff face: solid right, out is left
  [860, 620, 1280, 620, 0, -1], // right cliff top: solid below, out is up
];

export const CLIFF_TOP_Y = 620;
export const CHASM_FLOOR_Y = 700;
export const CHASM_LEFT_X = 420;
export const CHASM_RIGHT_X = 860;

// Materials: how far a stick may stretch past its rest length before it snaps,
// and how thick it draws. Ropes never push, only pull.
export const MATERIALS = {
  wood: { breakStrain: 0.14, width: 5 },
  steel: { breakStrain: 0.1, width: 4 },
  stone: { breakStrain: 0.08, width: 7 },
  rope: { breakStrain: 0.25, width: 2 },
};

// Box frames take hard knocks from contact alone, so they get a far more
// forgiving break strain than the material default.
export const BOX_BREAK_STRAIN = 0.6;

// The golden star the mast must touch, and the finish flag the ball must pass.
export const STAR = { x: 640, y: 180, reach: 26 };
export const FLAG_X = 800;

// The runner ball: size, and how fast its motor drives it across the bridge.
export const RUNNER_RADIUS = 18;
export const RUNNER_SPEED = 3;

// A thrown ball only shoves a structure when it is really moving; a slow ball
// rolling across a deck must never shove the deck out from under itself.
export const SHOVE_MIN_SPEED = 6;
export const SHOVE_SHARE = 0.5;

// Rolling friction: how much of a circle's sideways speed a stick bleeds per pass.
export const ROLL_FRICTION = 0.1;
// How much sideways speed a point loses when it rests on a stick or the ground.
export const REST_FRICTION = 0.3;

// The challenges: id, points, and the goal line shown in the side panel.
export const CHALLENGES = {
  bridge: {
    points: 100,
    goal: 'Span the chasm and roll the red ball past the golden flag.',
  },
  tower: {
    points: 80,
    goal: 'Raise a beam mast from the chasm floor until it touches the golden star.',
  },
  knockdown: {
    points: 60,
    goal: 'Three balls, one stone tower. Knock at least six joints loose.',
  },
  sandbox: {
    points: 0,
    goal: 'Free play — build anything, then knock it down.',
  },
};

// How many synchronous steps each demo scene pre-runs so its screenshot shows
// the settled state instead of the first frame.
export const DEMO_STEPS = {
  // The runner crosses at ~3 px a step and the deck sags under it, so at
  // ~170 steps it has just passed the flag: the win banner shows and the
  // ball rests at the flag, the truss visibly loaded behind it.
  bridge: 170,
  tower: 120,
  // Knockdown collapses fast: the balls strike at ~20 steps and the tower
  // is already flat by 60. At ~28 steps it is shearing and falling with
  // the balls still in flight — mid-collapse, not aftermath. (The live
  // frame loop adds a few steps after the pre-step, so this lands ~35.)
  knockdown: 28,
  sandbox: 100,
};

// Per-scene camera: the world is 1280x720 but the action lives in the bottom
// ~15% of it, so each scene zooms onto its own action. scale is the zoom,
// (cx, cy) the world point pinned to the centre of the canvas. The renderer
// applies these with setTransform; main.js inverts them for the mouse.
export const CAMERA = {
  // The chasm and the truss, deck to chord, ball mid-span.
  bridge: { scale: 1.5, cx: 640, cy: 640 },
  // The whole mast, feet on the chasm floor to the peak at the star.
  tower: { scale: 1.3, cx: 640, cy: 440 },
  // The thrown balls and the stone tower they are shearing through.
  knockdown: { scale: 1.6, cx: 950, cy: 520 },
  // The whole yard: box, crane, wheel and mini-tower in one frame.
  sandbox: { scale: 1.5, cx: 590, cy: 600 },
};

// Bridge demo: a truss deck across the chasm, deck at cliff-top height, the
// lower chord hanging below it. Deck points every 55 px, chord every 55 px.
export const BRIDGE = {
  deckY: 620,
  chordY: 676,
  stepX: 55,
  leftX: 420,
  rightX: 860,
};

// Mast demo: two columns with rungs and diagonals, feet pinned on the chasm
// floor, rising to a peak point that touches the star.
export const MAST = {
  leftX: 600,
  rightX: 680,
  footY: 700,
  topY: 220,
  levelH: 40,
  peakY: 180,
  ballR: 14,
};

// Knockdown demo: a stone truss tower on the right cliff, and three balls
// thrown at it from the left. Each ball is [x, y, vx, vy]. All three share
// the same horizontal speed so none rear-ends another mid-flight, and they
// are staggered in height so they strike the tower's upper sections in turn:
// a hit low on the tower shoves its base and tips it back into the chasm,
// while a hit high on the tower pushes the top over onto the cliff.
export const KNOCK_TOWER = {
  leftX: 1020,
  rightX: 1088,
  footY: 620,
  topY: 460,
  levelH: 40,
};
export const KNOCK_BALLS = [
  [760, 370, 12, 0],
  [800, 410, 12, 0],
  [840, 440, 12, 0],
];
export const KNOCK_BALL_R = 16;
export const KNOCK_WIN_JOINTS = 6;
export const KNOCK_FALL_Y = 640;
export const KNOCK_DRIFT_X = 80;

// Sandbox demo: a box on the left cliff, an A-frame crane with a rope-hung
// ball, a wheel resting in the chasm, and a small tower standing on the right.
// The mini-tower sits close to the crane cluster (x 920, not 1100) so one
// framed shot holds all four props instead of a sparse yard.
export const SANDBOX = {
  boxX: 200,
  boxY: 576,
  boxSize: 44,
  craneLeftX: 300,
  craneRightX: 380,
  craneApexX: 340,
  craneApexY: 500,
  craneBallR: 14,
  wheelX: 640,
  wheelR: 22,
  miniTowerX: 920,
};
