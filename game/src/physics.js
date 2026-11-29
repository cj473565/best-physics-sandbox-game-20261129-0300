// Bridgewright physics: a small Verlet engine.
// Points carry position and previous position (that is the velocity).
// Sticks hold two points at a rest distance and snap when strained
// past their material's limit. Circles roll on the ground and push
// points aside. Nothing here knows about the game: it only moves
// things, breaks things, and reports what broke.

import { WORLD, GROUND, MATERIALS } from './config.js';

export function makePoint(x, y, pinned = false) {
  return { x, y, ox: x, oy: y, pinned, r: 3 };
}

export function makeStick(a, b, material) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b,
    rest: Math.hypot(dx, dy),
    material,
    broken: false,
    strain: 0,
    hotSteps: 0,
  };
}

export function makeCircle(x, y, radius, opts = {}) {
  const c = makePoint(x, y);
  c.r = radius;
  c.circle = true;
  c.angle = 0;
  c.bounce = opts.bounce ?? 0.35;
  c.color = opts.color ?? '#d84a3a';
  c.kind = opts.kind ?? null;
  return c;
}

export class Engine {
  constructor() {
    this.points = [];
    this.sticks = [];
    this.broken = []; // sticks that snapped this step, for effects
    this.gravity = WORLD.gravity;
    this.wind = 0;
  }

  addPoint(p) {
    this.points.push(p);
    return p;
  }

  addStick(s) {
    this.sticks.push(s);
    return s;
  }

  removePoint(p) {
    this.points = this.points.filter((q) => q !== p);
    this.sticks = this.sticks.filter((s) => s.a !== p && s.b !== p);
  }

  removeStick(s) {
    this.sticks = this.sticks.filter((t) => t !== s);
  }

  step() {
    this.broken = [];
    for (const s of this.sticks) s.strain = 0;
    const g = this.gravity;
    for (const p of this.points) {
      if (p.pinned) continue;
      let vx = (p.x - p.ox) * WORLD.airDrag + this.wind;
      let vy = (p.y - p.oy) * WORLD.airDrag;
      // Plain points (box corners, beam ends) fall no faster than
      // 5 px a step: faster than the 6 px their collision zone spans,
      // a corner tunnels through a stick in a single step. Circles
      // are wide enough to keep their speed.
      if (!p.circle) {
        const sp = Math.hypot(vx, vy);
        if (sp > 5) {
          vx *= 5 / sp;
          vy *= 5 / sp;
        }
      }
      p.ox = p.x;
      p.oy = p.y;
      p.x += vx;
      p.y += vy + g;
    }
    for (let i = 0; i < WORLD.iterations; i++) {
      this.solveSticks();
      this.solveGround();
      this.solveCircles();
      this.solveStickCircles();
      this.solveStickPoints();
    }
    this.checkBreaks();
  }

  solveSticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const { a, b } = s;
      const dx0 = b.x - a.x;
      const dy0 = b.y - a.y;
      const dist0 = Math.hypot(dx0, dy0) || 0.0001;
      // Strain is measured before the solver corrects it: measuring
      // after would always read near zero and nothing would ever snap.
      s.strain = Math.max(s.strain, Math.abs(dist0 - s.rest) / s.rest);
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - s.rest) / dist;
      // A rope only pulls, never pushes.
      if (s.material === 'rope' && diff < 0) continue;
      const invA = a.pinned ? 0 : 1;
      const invB = b.pinned ? 0 : 1;
      const sum = invA + invB;
      if (sum === 0) continue;
      dx *= diff;
      dy *= diff;
      a.x += dx * (invA / sum);
      a.y += dy * (invA / sum);
      b.x -= dx * (invB / sum);
      b.y -= dy * (invB / sum);
    }
  }

  solveGround() {
    for (const p of this.points) {
      if (p.pinned) continue;
      const r = p.circle ? p.r : 2;
      for (const seg of GROUND) {
        const nx = seg.x2 - seg.x1;
        const ny = seg.y2 - seg.y1;
        const len2 = nx * nx + ny * ny;
        const closest = (x, y) => {
          let t = ((x - seg.x1) * nx + (y - seg.y1) * ny) / len2;
          t = Math.max(0, Math.min(1, t));
          return { x: seg.x1 + nx * t, y: seg.y1 + ny * t };
        };
        // Sample the point's path across the step, and push it back
        // to the side it came from: a fast corner otherwise tunnels
        // through the ground in one step and is never caught again.
        let hit = false;
        for (const f of [0, 0.34, 0.67, 1]) {
          const ix = p.ox + (p.x - p.ox) * f;
          const iy = p.oy + (p.y - p.oy) * f;
          const q = closest(ix, iy);
          if (Math.hypot(ix - q.x, iy - q.y) < r) {
            hit = true;
            break;
          }
        }
        if (!hit) continue;
        const qPrev = closest(p.ox, p.oy);
        let dx = p.ox - qPrev.x;
        let dy = p.oy - qPrev.y;
        const dPrev = Math.hypot(dx, dy);
        if (dPrev > 0.0001) {
          dx /= dPrev;
          dy /= dPrev;
        } else {
          dx = 0;
          dy = -1;
        }
        // Push out by the overlap only, along the normal: snapping
        // the point to sit above the closest point pins a ball to a
        // cliff edge, because the closest point stops at the
        // segment's end and the ball can never roll past it.
        const qCur = closest(p.x, p.y);
        const dCur = Math.hypot(p.x - qCur.x, p.y - qCur.y);
        const push = Math.max(0, r - dCur);
        const nx2 = p.x + dx * push;
        const ny2 = p.y + dy * push;
        p.ox += nx2 - p.x;
        p.oy += ny2 - p.y;
        p.x = nx2;
        p.y = ny2;
        // Rub off a little of the slide on contact: the ground grips.
        const vx = (p.x - p.ox) * 0.92;
        const vy = (p.y - p.oy) * 0.92;
        p.ox = p.x - vx;
        p.oy = p.y - vy;
      }
      // Walls and ceiling keep everything in view.
      if (p.x < r) p.x = r;
      if (p.x > WORLD.width - r) p.x = WORLD.width - r;
      if (p.y < r) p.y = r;
      if (p.y > WORLD.height - r) p.y = WORLD.height - r;
    }
  }

  solveCircles() {
    const circles = this.points.filter((p) => p.circle);
    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        const a = circles[i];
        const b = circles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (dist < min && dist > 0.0001) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          if (!a.pinned) { a.x -= nx * push; a.y -= ny * push; }
          if (!b.pinned) { b.x += nx * push; b.y += ny * push; }
        }
      }
      // A circle shoves loose points out of its way — but never a
      // point joined to it by a stick, which is its own structure:
      // shoving those launches the cart into the sky. Points that
      // are any stick's endpoint are skipped too: a wheel rolling
      // over a deck must not trip on every joint — the deck's sticks
      // are what hold it up.
      const c = circles[i];
      const joined = new Set();
      for (const s of this.sticks) {
        if (s.a === c) joined.add(s.b);
        if (s.b === c) joined.add(s.a);
      }
      const jointed = new Set();
      for (const s of this.sticks) {
        jointed.add(s.a);
        jointed.add(s.b);
      }
      for (const p of this.points) {
        if (p.circle || p.pinned || joined.has(p) || jointed.has(p)) continue;
        const dx = p.x - c.x;
        const dy = p.y - c.y;
        const dist = Math.hypot(dx, dy);
        const min = c.r + p.r;
        if (dist < min && dist > 0.0001) {
          const push = min - dist;
          p.x += (dx / dist) * push;
          p.y += (dy / dist) * push;
        }
      }
    }
  }

  // A circle rests on sticks it is not joined to: this is what lets a
  // wheel roll over a bridge deck or a ball sit on a box's edge.
  // Sticks joined to the circle itself are skipped, or a wheel would
  // be shoved off its own axle. Balls and wheels take different
  // paths through the same test: a ball flies at 14 px a step, so it
  // needs the swept check or it tunnels, and it hands its momentum
  // to the stick it hits or it never knocks a tower down. A wheel
  // rolls slowly on a deck, and the swept check plus the push fight
  // the cart's frame until the frame oscillates and launches; the
  // plain current-position test is what the cart was built on.
  solveStickCircles() {
    const circles = this.points.filter((p) => p.circle);
    for (const c of circles) {
      for (const s of this.sticks) {
        if (s.broken || c === s.a || c === s.b) continue;
        const dx = s.b.x - s.a.x;
        const dy = s.b.y - s.a.y;
        const len2 = dx * dx + dy * dy || 0.0001;
        const closest = (x, y) => {
          let t = ((x - s.a.x) * dx + (y - s.a.y) * dy) / len2;
          t = Math.max(0, Math.min(1, t));
          return { x: s.a.x + dx * t, y: s.a.y + dy * t, t };
        };
        if (c.kind === 'wheel') {
          // A wheel rolls on the deck chord, not on the truss posts
          // and diagonals that end at the deck points: a circle
          // overlapping a steep stick's endpoint gets shoved
          // sideways off it, and the shove fights the cart's frame
          // until the frame snaps. Shallow sticks (the deck itself)
          // always count, ends included, or the wheel falls through
          // the joints.
          const steep = Math.abs(dy) > Math.abs(dx) * 0.5;
          const q0 = closest(c.x, c.y);
          if (steep && (q0.t < 0.08 || q0.t > 0.92)) continue;
          const q = q0;
          let nx = c.x - q.x;
          let ny = c.y - q.y;
          const dist = Math.hypot(nx, ny);
          if (dist < c.r && dist > 0.0001) {
            nx /= dist;
            ny /= dist;
            c.x = q.x + nx * c.r;
            c.y = q.y + ny * c.r;
            const tl = Math.hypot(dx, dy) || 1;
            const tx = dx / tl;
            const ty = dy / tl;
            const vx = c.x - c.ox;
            const vy = c.y - c.oy;
            const along = vx * tx + vy * ty;
            c.ox = c.x - (vx - along * tx * 0.1);
            c.oy = c.y - (vy - along * ty * 0.1);
          } else if (dist <= 0.0001) {
            c.y = q.y - c.r;
          }
          continue;
        }
        let hit = null;
        for (const f of [0, 0.34, 0.67, 1]) {
          const ix = c.ox + (c.x - c.ox) * f;
          const iy = c.oy + (c.y - c.oy) * f;
          const q = closest(ix, iy);
          const dist = Math.hypot(ix - q.x, iy - q.y);
          if (dist < c.r) {
            hit = { q, dist, ix, iy };
            break;
          }
        }
        if (!hit) continue;
        // Push the ball out along the stick's own normal, on the side
        // the ball came from: a ball rolling on a deck is pushed
        // straight up off it, not back toward where it came from.
        // Using the vector from the closest point to the ball's old
        // position instead drags a sideways component into the push,
        // and a ball meeting a deck point head-on gets shoved back
        // the way it came and never rolls past it.
        const qPrev = closest(c.ox, c.oy);
        const sl = Math.hypot(dx, dy) || 1;
        let nx = dy / sl;
        let ny = -dx / sl;
        if ((c.ox - qPrev.x) * nx + (c.oy - qPrev.y) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        const qCur = closest(c.x, c.y);
        // Push out by the overlap only, along the stick's normal:
        // snapping the ball to sit above the closest point drags it
        // back to a deck joint's x every iteration, and the ball
        // never rolls past the joint.
        const dCur = Math.hypot(c.x - qCur.x, c.y - qCur.y);
        const push = Math.max(0, c.r - dCur);
        const nx2 = c.x + nx * push;
        const ny2 = c.y + ny * push;
        // Move the old position by the same push, or the push
        // itself becomes velocity.
        c.ox += nx2 - c.x;
        c.oy += ny2 - c.y;
        c.x = nx2;
        c.y = ny2;
        // A fast ball hands its momentum to the stick it hits:
        // shove the stick's ends away from the ball, weighted by
        // how close the hit is to each end, and leave their old
        // positions alone so the shove becomes velocity. Without
        // this a thrown ball just bounces off a tower it never
        // moves. The gate is 6 px a step: the bridge runner rolls
        // at 3 and must not shove the deck it rolls on, while a
        // ball thrown at a tower flies at 13 or 14.
        const speed = Math.hypot(c.x - c.ox, c.y - c.oy);
        if (speed > 6) {
          const shove = (c.r - hit.dist) * 0.5;
          if (!s.a.pinned) {
            s.a.x -= nx * shove * (1 - qCur.t);
            s.a.y -= ny * shove * (1 - qCur.t);
          }
          if (!s.b.pinned) {
            s.b.x -= nx * shove * qCur.t;
            s.b.y -= ny * shove * qCur.t;
          }
        }
        // Rolling friction: keep the velocity out of the stick,
        // bleed a tenth of the slide along it each pass, so a wheel
        // does not slowly slide sideways on a sagging deck.
        const tl = Math.hypot(dx, dy) || 1;
        const tx = dx / tl;
        const ty = dy / tl;
        const vx = c.x - c.ox;
        const vy = c.y - c.oy;
        const along = vx * tx + vy * ty;
        c.ox = c.x - (vx - along * tx * 0.1);
        c.oy = c.y - (vy - along * ty * 0.1);
      }
    }
  }

  // A plain point rests on sticks it is not joined to: this is what
  // lets one box sit on another instead of sinking through it. A
  // point that is the stick's own endpoint is skipped, or every part
  // would shove itself off its own frame. The check samples the
  // point's path across the step (not just where it landed), or a
  // fast-falling corner tunnels straight through a thin stick — and
  // the push always goes back to the side the point came from, so a
  // corner that dips a hair past the stick is lifted back out of it
  // instead of being shoved through it.
  solveStickPoints() {
    for (const p of this.points) {
      if (p.circle || p.pinned) continue;
      for (const s of this.sticks) {
        if (s.broken || p === s.a || p === s.b) continue;
        const dx = s.b.x - s.a.x;
        const dy = s.b.y - s.a.y;
        const len2 = dx * dx + dy * dy || 0.0001;
        const closest = (x, y) => {
          let t = ((x - s.a.x) * dx + (y - s.a.y) * dy) / len2;
          t = Math.max(0, Math.min(1, t));
          return { x: s.a.x + dx * t, y: s.a.y + dy * t };
        };
        // Did the point's path come within its radius of the stick?
        let hit = false;
        for (const f of [0, 0.34, 0.67, 1]) {
          const ix = p.ox + (p.x - p.ox) * f;
          const iy = p.oy + (p.y - p.oy) * f;
          const q = closest(ix, iy);
          if (Math.hypot(ix - q.x, iy - q.y) < p.r) {
            hit = true;
            break;
          }
        }
        if (!hit) continue;
        // The side it came from: where it was at the step's start.
        const qPrev = closest(p.ox, p.oy);
        let nx = p.ox - qPrev.x;
        let ny = p.oy - qPrev.y;
        const dPrev = Math.hypot(nx, ny);
        if (dPrev > 0.0001) {
          nx /= dPrev;
          ny /= dPrev;
        } else {
          nx = 0;
          ny = -1;
        }
        const qCur = closest(p.x, p.y);
        const nx2 = qCur.x + nx * p.r;
        const ny2 = qCur.y + ny * p.r;
        // Move the old position by the same push, or the push itself
        // becomes velocity and the point jitters off the stick.
        p.ox += nx2 - p.x;
        p.oy += ny2 - p.y;
        p.x = nx2;
        p.y = ny2;
        // Contact friction: bleed most of the slide along the stick,
        // or a box resting on another box walks off it and topples.
        const tl = Math.hypot(dx, dy) || 1;
        const tx = dx / tl;
        const ty = dy / tl;
        const vx = p.x - p.ox;
        const vy = p.y - p.oy;
        const along = vx * tx + vy * ty;
        p.ox = p.x - (vx - along * tx * 0.3);
        p.oy = p.y - (vy - along * ty * 0.3);
      }
    }
  }

  checkBreaks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      // A stick may carry its own limit: a box frame is a rigid body
      // and must not snap from the few pixels of strain that contact
      // pushes cause, while a bridge beam breaks at its material's
      // normal limit.
      const limit = s.breakStrain ?? MATERIALS[s.material].breakStrain;
      if (s.strain > limit) {
        s.hotSteps += 1;
        if (s.hotSteps >= 3) {
          s.broken = true;
          this.broken.push(s);
        }
      } else {
        s.hotSteps = 0;
      }
    }
    if (this.broken.length > 0) {
      this.sticks = this.sticks.filter((s) => !s.broken);
    }
  }
}
