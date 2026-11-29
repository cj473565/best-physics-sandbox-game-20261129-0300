// Bridgewright world: what is in the scene and what counts as winning.
// The world owns the engine's contents that are not the player's own
// parts: the knockdown tower, the runner ball, the star, the flag, the
// particles that fly when something snaps, and the three challenges'
// win checks. Player parts are plain points and sticks too; the world
// only remembers which ones belong to a box, a wheel or the runner so
// the renderer can draw them right.

import { Engine, makePoint, makeStick, makeCircle } from './physics.js';
import { WORLD, GROUND, MATERIALS, BALL, WHEEL, BOX, STAR, FLAG, TOWER, CHALLENGES } from './config.js';

export class World {
  constructor() {
    this.engine = new Engine();
    this.particles = [];
    this.boxes = []; // {points:[4], sticks:[...]} frames the player or the tower built
    this.wheels = []; // circle points drawn with spokes
    this.balls = []; // circle points drawn as balls
    this.pins = []; // pinned points the player placed
    this.towerPoints = []; // truss joints, with their home positions
    this.runner = null; // the ball that rolls across the bridge
    this.runnerRolling = false; // true once the player presses Roll
    this.challengeIndex = 0;
    this.won = { bridge: false, star: false, knockdown: false };
    this.score = 0;
    this.partsUsed = 0;
    this.knockdownBalls = 3;
    this.message = '';
    this.messageAt = 0;
    this.time = 0;
    this.buildTower();
  }

  get challenge() {
    return CHALLENGES[this.challengeIndex];
  }

  setChallenge(i) {
    this.challengeIndex = i;
    this.message = '';
  }

  // ---- structures the world provides ----

  buildTower() {
    // A truss tower of joined beams on the right cliff. Boxes cannot
    // stack in this engine — their frames shear apart — so the tower
    // is a single rigid frame of shared points: two posts, rungs and
    // diagonals. It stands on its own feet and topples when the balls
    // hit it, which is exactly the knockdown the challenge wants.
    const { x, baseY } = TOWER;
    const half = 34;
    const step = 40;
    const levels = 5;
    const left = [];
    const right = [];
    for (let i = 0; i < levels; i++) {
      const y = baseY - i * step;
      left.push(this.engine.addPoint(makePoint(x - half, y)));
      right.push(this.engine.addPoint(makePoint(x + half, y)));
    }
    this.towerPoints = [];
    for (let i = 0; i < levels; i++) {
      this.towerPoints.push({ p: left[i], ox: left[i].x, oy: left[i].y });
      this.towerPoints.push({ p: right[i], ox: right[i].x, oy: right[i].y });
    }
    const truss = (a, b) => {
      const s = this.engine.addStick(makeStick(a, b, 'stone'));
      // Sturdy enough to stand under its own weight, weak enough
      // that a ball at full speed breaks it.
      s.breakStrain = 0.1;
      return s;
    };
    for (let i = 0; i < levels; i++) {
      truss(left[i], right[i]);
      if (i < levels - 1) {
        truss(left[i], left[i + 1]);
        truss(right[i], right[i + 1]);
        truss(left[i], right[i + 1]);
        truss(right[i], left[i + 1]);
      }
    }
  }

  // ---- the bridge runner ----

  // The bridge challenge's vehicle is a single ball, not a cart: a
  // cart is a rigid frame of circles and sticks, and the frame
  // solver fights the wheel collisions until the frame oscillates
  // and tears itself apart. A ball has no frame to break, so it
  // rolls across a deck the same way every time.
  buildRunner() {
    if (this.runner) return;
    this.runner = this.spawnBall(300, 604);
  }

  removeRunner() {
    if (!this.runner) return;
    this.engine.removePoint(this.runner);
    this.balls = this.balls.filter((b) => b !== this.runner);
    this.runner = null;
    this.runnerRolling = false;
  }

  // ---- player spawns ----

  spawnBox(cx, cy, size = BOX.size, material = 'wood') {
    const h = size / 2;
    const pts = [
      this.engine.addPoint(makePoint(cx - h, cy - h)),
      this.engine.addPoint(makePoint(cx + h, cy - h)),
      this.engine.addPoint(makePoint(cx + h, cy + h)),
      this.engine.addPoint(makePoint(cx - h, cy + h)),
    ];
    const sticks = [
      this.engine.addStick(makeStick(pts[0], pts[1], material)),
      this.engine.addStick(makeStick(pts[1], pts[2], material)),
      this.engine.addStick(makeStick(pts[2], pts[3], material)),
      this.engine.addStick(makeStick(pts[3], pts[0], material)),
      this.engine.addStick(makeStick(pts[0], pts[2], material)),
      this.engine.addStick(makeStick(pts[1], pts[3], material)),
    ];
    // A box is a rigid frame: its sticks only give way under a real
    // slam (a ball at full speed), never from resting contact, or
    // every box collapses the moment it touches another one.
    for (const s of sticks) s.breakStrain = 0.6;
    const box = { points: pts, sticks, material };
    this.boxes.push(box);
    this.partsUsed += 1;
    return box;
  }

  spawnBall(x, y) {
    const c = makeCircle(x, y, BALL.radius, { color: BALL.color, bounce: 0.5, kind: 'ball' });
    this.engine.addPoint(c);
    this.balls.push(c);
    this.partsUsed += 1;
    return c;
  }

  spawnWheel(x, y) {
    const c = makeCircle(x, y, WHEEL.radius, { color: WHEEL.color, bounce: 0.2, kind: 'wheel' });
    this.engine.addPoint(c);
    this.wheels.push(c);
    this.partsUsed += 1;
    return c;
  }

  spawnBeam(x1, y1, x2, y2, material = 'wood') {
    const a = this.engine.addPoint(makePoint(x1, y1));
    const b = this.engine.addPoint(makePoint(x2, y2));
    const s = this.engine.addStick(makeStick(a, b, material));
    this.partsUsed += 1;
    return s;
  }

  // Join two points that already exist (snapped ends), so a beam
  // shares its endpoints with the parts it touches.
  spawnBeamBetween(a, b, material = 'wood') {
    const s = this.engine.addStick(makeStick(a, b, material));
    this.partsUsed += 1;
    return s;
  }

  spawnRope(x1, y1, x2, y2) {
    return this.spawnBeam(x1, y1, x2, y2, 'rope');
  }

  spawnPin(x, y) {
    const p = this.engine.addPoint(makePoint(x, y, true));
    this.pins.push(p);
    this.partsUsed += 1;
    return p;
  }

  // ---- each frame ----

  step() {
    this.time += 1;
    // The runner ball rolls right at a steady 3 px a step while it
    // is short of the flag, once the player has pressed Roll.
    // Setting its old x each frame is a motor, not a teleport: the
    // ball still has to be held up by the deck, and if the bridge
    // gives way it falls into the chasm.
    if (this.challenge.id === 'bridge' && this.runner && this.runnerRolling && this.runner.x < FLAG.x + 40) {
      this.runner.ox = this.runner.x - 3;
    }
    this.engine.step();
    for (const s of this.engine.broken) {
      this.burst((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, MATERIALS[s.material].color);
    }
    // Prune boxes whose frame has lost every stick.
    this.boxes = this.boxes.filter((b) => b.sticks.some((s) => !s.broken));
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.25;
      p.life -= 1;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.checkWins();
  }

  burst(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 3;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1,
        life: 25 + Math.random() * 20,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  celebrate(x, y) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 4;
      const colors = ['#ffd23f', '#ff5d8f', '#4ecdc4', '#7bc96f', '#ff9f43'];
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 2,
        life: 40 + Math.random() * 30,
        color: colors[i % colors.length],
        size: 3 + Math.random() * 3,
      });
    }
  }

  // ---- win checks ----

  checkWins() {
    if (this.challenge.id === 'bridge' && !this.won.bridge && this.runner) {
      if (this.runner.x > FLAG.x - 10 && this.runner.y < 640) {
        this.win('bridge', 'The ball rolled across! +100');
        this.celebrate(FLAG.x, FLAG.y - 60);
      }
    }
    if (this.challenge.id === 'star' && !this.won.star) {
      for (const p of this.engine.points) {
        const d = Math.hypot(p.x - STAR.x, p.y - STAR.y);
        if (d < STAR.r + 6) {
          this.win('star', 'You touched the star! +80');
          this.celebrate(STAR.x, STAR.y);
          break;
        }
      }
    }
    if (this.challenge.id === 'knockdown' && !this.won.knockdown) {
      const fallen = (this.towerPoints || []).filter((t) => {
        return t.p.y > 640 || Math.abs(t.p.x - t.ox) > 80;
      }).length;
      if (fallen >= 6) {
        this.win('knockdown', `Tower down — ${fallen} joints knocked loose! +60`);
        this.celebrate(TOWER.x, 480);
      }
    }
  }

  win(id, text) {
    this.won[id] = true;
    this.score += CHALLENGES.find((c) => c.id === id).points;
    this.message = text;
    this.messageAt = this.time;
  }

  clearPlayerParts() {
    this.engine.points = [];
    this.engine.sticks = [];
    this.boxes = [];
    this.wheels = [];
    this.balls = [];
    this.pins = [];
    this.removeRunner();
    this.partsUsed = 0;
    this.buildTower();
  }

  resetChallenge() {
    this.clearPlayerParts();
    this.won = { bridge: false, star: false, knockdown: false };
    this.score = 0;
    this.knockdownBalls = 3;
    if (this.challenge.id === 'bridge') this.buildRunner();
  }
}
