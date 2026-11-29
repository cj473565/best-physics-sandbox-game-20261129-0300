// Bridgewright — the Verlet physics solver.
// Points carry a current and a previous position; velocity is the difference
// between them. Sticks hold two points at a rest length. Circles are free
// bodies with their own position history. The solver runs in passes: sticks,
// then ground, then circles against sticks, circles against each other, and
// finally loose points against sticks (so a box can sit on a beam).
//
// Two rules keep the whole thing stable, and every resolver below follows them:
// a push moves a body by the overlap only, along the surface's own normal on
// the side the body came from (never a snap to the surface, never a sideways
// shove); and after the push, the part of the body's velocity that points into
// the surface is cancelled, so a resting body stays at rest instead of piling
// up gravity's pull inside the contact. Friction is bled once per step (on
// the first solver pass), never once per pass, or it would eat every rolling
// ball's speed ten times over.

import {
  AIR_DRAG,
  GRAVITY,
  MATERIALS,
  REST_FRICTION,
  ROLL_FRICTION,
  SHOVE_MIN_SPEED,
  SHOVE_SHARE,
  SOLVER_PASSES,
} from './config.js';

/** A simulated point: current position, previous position, pinned flag, group tag. */
export function makePoint(x, y, pinned = false, group = 'player') {
  return { x, y, px: x, py: y, pinned, group, hx: x, hy: y };
}

/** A stick between two points. `rope` sticks only pull, never push. */
export function makeStick(a, b, material = 'wood', opts = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const mat = MATERIALS[material] ?? MATERIALS.wood;
  return {
    a,
    b,
    rest: Math.hypot(dx, dy),
    material,
    rope: !!opts.rope,
    breakStrain: opts.breakStrain ?? mat.breakStrain,
    group: opts.group ?? 'player',
    broken: false,
  };
}

/** A free circle with its own position history. `kind` is 'ball' or 'wheel'. */
export function makeCircle(x, y, r, kind = 'ball', vx = 0, vy = 0) {
  return { x, y, px: x - vx, py: y - vy, r, kind, group: 'player' };
}

/** A fresh simulation: the lists the solver walks, plus the ground segments. */
export function createSim(ground) {
  return { points: [], sticks: [], circles: [], ground };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Closest point on segment (x1,y1)-(x2,y2) to (x,y); returns [cx, cy, t]. */
export function nearestOnSegment(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((x - x1) * dx + (y - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return [x1 + dx * t, y1 + dy * t, t];
}

/**
 * The push direction for a contact with a segment: the segment's own normal,
 * on the side the body came from. A pure normal has no sideways component, so
 * a rolling ball is never dragged backwards by its own motion; the side the
 * body came from is read off its previous position (falling back to the
 * current one when it sits exactly on the segment).
 */
function pushDirection(cx, cy, px, py, x, y, sx, sy) {
  const sl = Math.hypot(sx, sy) || 1;
  let nx = -sy / sl;
  let ny = sx / sl;
  const sidePrev = (px - cx) * nx + (py - cy) * ny;
  if (sidePrev < -0.001) {
    nx = -nx;
    ny = -ny;
  } else if (Math.abs(sidePrev) <= 0.001) {
    const sideNow = (x - cx) * nx + (y - cy) * ny;
    if (sideNow < 0) {
      nx = -nx;
      ny = -ny;
    }
  }
  return [nx, ny];
}

/** Bleed a share of the tangential part of a body's velocity. */
function bleedTangential(body, tx, ty, share) {
  const vx = body.x - body.px;
  const vy = body.y - body.py;
  const vt = vx * tx + vy * ty;
  body.px = body.x - (vx - share * vt * tx);
  body.py = body.y - (vy - share * vt * ty);
}

/**
 * Remove the part of a body's velocity that points into a surface: after a
 * contact push, the body must not keep falling into the surface it rests on.
 * (nx, ny) is the outward normal. Only the inward component is removed, so
 * a ball keeps its sideways roll and a hard hit keeps its bounce-free stop.
 */
function cancelInwardVelocity(body, nx, ny) {
  const vx = body.x - body.px;
  const vy = body.y - body.py;
  const vn = vx * nx + vy * ny;
  if (vn >= 0) return;
  body.px = body.x - (vx - vn * nx);
  body.py = body.y - (vy - vn * ny);
}

/**
 * Move a body by (dx, dy). Only the current position moves: a contact push
 * must not carry the previous position with it, or gravity's velocity would
 * pile up inside every resting contact instead of being cancelled.
 */
function shove(body, dx, dy) {
  body.x += dx;
  body.y += dy;
}

/** One Verlet integration step for every free point and circle. */
function integrate(sim) {
  for (const p of sim.points) {
    if (p.pinned) continue;
    let vx = (p.x - p.px) * AIR_DRAG;
    let vy = (p.y - p.py) * AIR_DRAG;
    // Terminal velocity: a point that falls too fast would tunnel through
    // the ground in a single step, so its speed is capped here.
    const sp = Math.hypot(vx, vy);
    if (sp > 16) {
      vx = (vx / sp) * 16;
      vy = (vy / sp) * 16;
    }
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + GRAVITY;
  }
  for (const c of sim.circles) {
    let vx = (c.x - c.px) * AIR_DRAG;
    let vy = (c.y - c.py) * AIR_DRAG;
    // A circle faster than its own diameter in a step would tunnel through
    // a beam; cap the speed below that (the smallest circle is 14 px wide).
    const sp = Math.hypot(vx, vy);
    if (sp > 24) {
      vx = (vx / sp) * 24;
      vy = (vy / sp) * 24;
    }
    c.px = c.x;
    c.py = c.y;
    c.x += vx;
    c.y += vy + GRAVITY;
  }
}

/** Enforce stick lengths; snap any stick stretched past its break strain. */
function solveSticks(sim) {
  for (const s of sim.sticks) {
    if (s.broken) continue;
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) continue;
    const strain = Math.abs(len - s.rest) / s.rest;
    if (strain > s.breakStrain) {
      s.broken = true;
      continue;
    }
    if (s.rope && len <= s.rest) continue; // a slack rope pulls nothing
    const diff = (len - s.rest) / len;
    const ux = dx * diff;
    const uy = dy * diff;
    const aPinned = s.a.pinned;
    const bPinned = s.b.pinned;
    if (!aPinned && !bPinned) {
      s.a.x += ux * 0.5;
      s.a.y += uy * 0.5;
      s.b.x -= ux * 0.5;
      s.b.y -= uy * 0.5;
    } else if (!aPinned) {
      s.a.x += ux;
      s.a.y += uy;
    } else if (!bPinned) {
      s.b.x -= ux;
      s.b.y -= uy;
    }
  }
  // Drop snapped sticks so later passes never see them.
  for (let i = sim.sticks.length - 1; i >= 0; i--) {
    if (sim.sticks[i].broken) sim.sticks.splice(i, 1);
  }
}

/**
 * Keep points out of the ground; friction stops them sliding forever.
 * The check is swept: it samples the point's path from its previous position
 * to its current one, so a fast-falling point cannot jump clean through a
 * ground segment between steps. A point found on the wrong side of a segment
 * (inside the solid) is pushed back out to the surface, however deep it got —
 * the segment's outward normal says which side is out, so a point that has
 * already tunnelled in is still recovered instead of falling forever.
 */
function solveGroundPoints(sim, firstPass) {
  for (const p of sim.points) {
    if (p.pinned) continue;
    for (const [x1, y1, x2, y2, nx, ny] of sim.ground) {
      const mx = p.x - p.px;
      const my = p.y - p.py;
      const moved = Math.hypot(mx, my);
      const steps = Math.min(12, Math.max(1, Math.ceil(moved / 2)));
      let bestDist = Infinity;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sx = p.px + mx * t;
        const sy = p.py + my * t;
        const [cx, cy] = nearestOnSegment(sx, sy, x1, y1, x2, y2);
        const d = Math.hypot(sx - cx, sy - cy);
        if (d < bestDist) bestDist = d;
      }
      // Signed distance of the current position from the segment, along the
      // outward normal; and whether its projection falls on the segment.
      const [ccx, ccy] = nearestOnSegment(p.x, p.y, x1, y1, x2, y2);
      const segLen2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
      const tRaw = segLen2 === 0 ? 0 : ((p.x - x1) * (x2 - x1) + (p.y - y1) * (y2 - y1)) / segLen2;
      const signed = (p.x - ccx) * nx + (p.y - ccy) * ny;
      const radius = 2;
      const crossed = bestDist < radius;
      // A body already inside the solid is pushed back out — but only when it
      // is near this surface. A body resting on a perpendicular surface (a
      // tower foot standing on the cliff top, 160 px from the cliff face) is
      // also "inside" the face's half-plane, and must be left alone: the
      // cliff top's own check is the one that owns it.
      const inside = signed < radius && signed > -64 && tRaw >= 0 && tRaw <= 1;
      if (!crossed && !inside) continue;
      if (signed >= radius) continue;
      const push = Math.min(radius - signed, 400);
      shove(p, nx * push, ny * push);
      cancelInwardVelocity(p, nx, ny);
      // Ground tangent: bleed sideways speed so things come to rest.
      if (firstPass) {
        const gl = Math.hypot(x2 - x1, y2 - y1) || 1;
        bleedTangential(p, (x2 - x1) / gl, (y2 - y1) / gl, REST_FRICTION);
      }
    }
  }
}

/** Keep circles out of the ground; they roll instead of sliding. */
function solveGroundCircles(sim, firstPass) {
  for (const c of sim.circles) {
    for (const [x1, y1, x2, y2, nx, ny] of sim.ground) {
      const mx = c.x - c.px;
      const my = c.y - c.py;
      const moved = Math.hypot(mx, my);
      const steps = Math.min(12, Math.max(1, Math.ceil(moved / 2)));
      let bestDist = Infinity;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sx = c.px + mx * t;
        const sy = c.py + my * t;
        const [cx, cy] = nearestOnSegment(sx, sy, x1, y1, x2, y2);
        const d = Math.hypot(sx - cx, sy - cy);
        if (d < bestDist) bestDist = d;
      }
      const [ccx, ccy] = nearestOnSegment(c.x, c.y, x1, y1, x2, y2);
      const segLen2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
      const tRaw = segLen2 === 0 ? 0 : ((c.x - x1) * (x2 - x1) + (c.y - y1) * (y2 - y1)) / segLen2;
      const signed = (c.x - ccx) * nx + (c.y - ccy) * ny;
      const crossed = bestDist < c.r;
      // Same near-surface gate as for points: a ball resting on one surface
      // must not be shoved by a perpendicular segment's half-plane.
      const inside = signed < c.r && signed > -64 && tRaw >= 0 && tRaw <= 1;
      if (!crossed && !inside) continue;
      if (signed >= c.r) continue;
      const push = Math.min(c.r - signed, 400);
      shove(c, nx * push, ny * push);
      cancelInwardVelocity(c, nx, ny);
      if (firstPass) {
        const gl = Math.hypot(x2 - x1, y2 - y1) || 1;
        bleedTangential(c, (x2 - x1) / gl, (y2 - y1) / gl, 0.08);
      }
    }
  }
}

/**
 * Circles against sticks. Checked at the current spot and at the midpoint of
 * the step, so a fast ball cannot tunnel through a thin beam. A fast ball
 * shoves the stick's endpoints (weighted by where along the stick it hit);
 * the endpoints' previous positions stay put, so the shove becomes velocity
 * and the structure takes the hit.
 */
function solveCircleSticks(sim, firstPass) {
  for (const c of sim.circles) {
    const speed = Math.hypot(c.x - c.px, c.y - c.py);
    for (const s of sim.sticks) {
      if (s.broken) continue;
      // Test the midpoint of the step first (the deeper catch), then the end.
      const spots = [
        [(c.x + c.px) / 2, (c.y + c.py) / 2],
        [c.x, c.y],
      ];
      for (const [sx, sy] of spots) {
        const [cx, cy, t] = nearestOnSegment(sx, sy, s.a.x, s.a.y, s.b.x, s.b.y);
        const dx = sx - cx;
        const dy = sy - cy;
        const dist = Math.hypot(dx, dy);
        if (dist >= c.r) continue;
        const [nx, ny] = pushDirection(cx, cy, c.px, c.py, sx, sy, s.b.x - s.a.x, s.b.y - s.a.y);
        const push = c.r - dist;
        // Push the current position out by the overlap, then stop it falling
        // further into the stick.
        shove(c, nx * push, ny * push);
        cancelInwardVelocity(c, nx, ny);
        // Rolling friction along the stick, once per step.
        if (firstPass) {
          const sl = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) || 1;
          bleedTangential(c, (s.b.x - s.a.x) / sl, (s.b.y - s.a.y) / sl, ROLL_FRICTION);
        }
        // A fast ball hands its momentum to the structure, once per step:
        // repeating the shove on every solver pass would drive joints
        // through the ground faster than the ground can push them back.
        // The shove scales with the ball's speed — its momentum — not with
        // how deep it happens to overlap the stick, or a fast ball that
        // barely dents the surface would hand over nothing. It is applied
        // as a velocity, by shifting the endpoints' previous positions:
        // moving the current position would teleport a joint and snap its
        // sticks, while a velocity lets the tower lean and topple as one.
        // The endpoints are shoved AWAY from the ball — along the opposite
        // of the normal that pushes the ball back — so the tower topples in
        // the direction the ball is travelling, not back toward the thrower.
        if (firstPass && c.kind === 'ball' && speed > SHOVE_MIN_SPEED) {
          const shoveAmt = speed * SHOVE_SHARE;
          const wa = 1 - t;
          const wb = t;
          if (!s.a.pinned) {
            s.a.px -= nx * shoveAmt * wa;
            s.a.py -= ny * shoveAmt * wa;
          }
          if (!s.b.pinned) {
            s.b.px -= nx * shoveAmt * wb;
            s.b.py -= ny * shoveAmt * wb;
          }
        }
        break; // one resolution per stick per pass
      }
    }
  }
}

/** Circles against each other: push apart along the line between centres. */
function solveCirclePairs(sim) {
  const cs = sim.circles;
  for (let i = 0; i < cs.length; i++) {
    for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i];
      const b = cs[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = a.r + b.r;
      if (dist >= min || dist === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (min - dist) / 2;
      shove(a, -nx * push, -ny * push);
      shove(b, nx * push, ny * push);
      // Stop each of them moving into the other along the same line.
      cancelInwardVelocity(a, -nx, -ny);
      cancelInwardVelocity(b, nx, ny);
    }
  }
}

/**
 * Loose points against sticks (a box corner resting on a beam, a mast point
 * brushing a rope). Points that are an endpoint of the stick are skipped.
 * A point's speed is capped after the push so a caught corner cannot launch.
 */
function solvePointSticks(sim, firstPass) {
  for (const p of sim.points) {
    if (p.pinned) continue;
    for (const s of sim.sticks) {
      if (s.broken || s.a === p || s.b === p) continue;
      const [cx, cy] = nearestOnSegment(p.x, p.y, s.a.x, s.a.y, s.b.x, s.b.y);
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy);
      const radius = 3;
      if (dist >= radius) continue;
      const [nx, ny] = pushDirection(cx, cy, p.px, p.py, p.x, p.y, s.b.x - s.a.x, s.b.y - s.a.y);
      shove(p, nx * (radius - dist), ny * (radius - dist));
      cancelInwardVelocity(p, nx, ny);
      if (firstPass) {
        const sl = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) || 1;
        bleedTangential(p, (s.b.x - s.a.x) / sl, (s.b.y - s.a.y) / sl, REST_FRICTION);
      }
      // Cap the point's speed so a resolved corner stays put.
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      const sp = Math.hypot(vx, vy);
      if (sp > 5) {
        p.px = p.x - (vx / sp) * 5;
        p.py = p.y - (vy / sp) * 5;
      }
    }
  }
}

/**
 * One full simulation step: integrate, then run the constraint passes.
 * The ground solves run last in every pass (and once more after the loop),
 * so nothing a shove or a stick correction pushed below the terrain can end
 * a step buried under it.
 */
export function stepSim(sim) {
  integrate(sim);
  for (let pass = 0; pass < SOLVER_PASSES; pass++) {
    solveSticks(sim);
    solveCircleSticks(sim, pass === 0);
    solveCirclePairs(sim);
    solvePointSticks(sim, pass === 0);
    solveGroundPoints(sim, pass === 0);
    solveGroundCircles(sim, pass === 0);
  }
  solveGroundPoints(sim, false);
  solveGroundCircles(sim, false);
}
