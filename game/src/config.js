// Bridgewright — a physics sandbox game.
// Shared constants: world size, materials, challenges, colours.
// No library, no network: everything the game draws comes from here
// and the other files under src/.

export const WORLD = {
  width: 1280,
  height: 720,
  gravity: 0.45,
  airDrag: 0.999,
  iterations: 10,
  groundFriction: 0.92,
};

// The ground is a list of segments. Two cliffs with a chasm between
// them: the left cliff ends at x=430, the right cliff starts at x=850,
// both at y=620. The gap is the bridge challenge.
export const GROUND = [
  { x1: -40, y1: 620, x2: 430, y2: 620 },
  { x1: 430, y1: 620, x2: 430, y2: 720 },
  { x1: 430, y1: 720, x2: 850, y2: 720 },
  { x1: 850, y1: 620, x2: 850, y2: 720 },
  { x1: 850, y1: 620, x2: 1320, y2: 620 },
];

export const CLIFF = { leftEnd: 430, rightStart: 850, top: 620 };

// Materials: what a stick is made of decides how far it can stretch
// before it snaps, and how it looks.
export const MATERIALS = {
  wood: { breakStrain: 0.09, color: '#a9713f', edge: '#7d4f27', width: 7, cost: 1 },
  steel: { breakStrain: 0.05, color: '#7e93a8', edge: '#55697e', width: 5, cost: 3 },
  rope: { breakStrain: 0.22, color: '#c8a86a', edge: '#a5824a', width: 3, cost: 1, rope: true },
  stone: { breakStrain: 0.03, color: '#8d8d94', edge: '#63636a', width: 9, cost: 2 },
};

// Ball and wheel sizes.
export const BALL = { radius: 16, color: '#d84a3a', cost: 2 };
export const WHEEL = { radius: 22, color: '#33333a', cost: 3 };
export const BOX = { size: 44, color: '#b08954', cost: 2 };

// The three challenges. Each names its goal, its reward in points,
// and the zone or object the player must satisfy.
export const CHALLENGES = [
  {
    id: 'bridge',
    name: 'Span the Gap',
    goal: 'Build a bridge over the chasm, then press Roll and watch the ball cross it to the flag.',
    points: 100,
  },
  {
    id: 'star',
    name: 'Reach the Star',
    goal: 'Build a beam mast high enough to touch the golden star. Pins hold, beams bend, stone is heavy.',
    points: 80,
  },
  {
    id: 'knockdown',
    name: 'Knockdown',
    goal: 'Three balls, one truss tower. Knock at least six joints loose to win.',
    points: 60,
  },
];

export const STAR = { x: 640, y: 150, r: 30 };
export const FLAG = { x: 900, y: 620 };
export const TOWER = { x: 1020, baseY: 620, rows: 5, cols: 3 };
