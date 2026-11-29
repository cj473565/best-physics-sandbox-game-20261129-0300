// Bridgewright — the renderer: everything the player sees on the canvas.
// Dark slate playfield, warm wooden beams, grey steel, heavy stone, a red ball,
// a golden star and a golden flag. Sticks draw as thick lines in their
// material's colour with a darker edge; circles draw filled with a highlight;
// the ground draws as solid cliff shapes with a lit top edge.

import { CAMERA, CANVAS_H, CANVAS_W, CLIFF_TOP_Y, STAR } from './config.js';

const SKY_TOP = '#232c3d';
const SKY_BOTTOM = '#141922';
const GROUND_FILL = '#39424f';
const GROUND_EDGE = '#5b6b7d';
const CHASM_SHADE = '#0e1219';
const PIN_DOT = '#e8e4d8';
const WOOD = '#c08a4e';
const WOOD_EDGE = '#7d5a2e';
const STEEL = '#aab6c2';
const STEEL_EDGE = '#6d7a87';
const STONE = '#8f867a';
const STONE_EDGE = '#5f594f';
const ROPE = '#d9c88f';
const BALL_FILL = '#e5484d';
const BALL_EDGE = '#8f1d20';
const WHEEL_FILL = '#7d8aa0';
const STAR_FILL = '#f5c542';
const FLAG_FILL = '#f5c542';
const TEXT_MAIN = '#f2ede1';
const TEXT_DIM = '#aab2bf';

function materialColors(material) {
  if (material === 'steel') return [STEEL, STEEL_EDGE, 4];
  if (material === 'stone') return [STONE, STONE_EDGE, 7];
  if (material === 'rope') return [ROPE, ROPE, 2];
  return [WOOD, WOOD_EDGE, 5];
}

/** A five-pointed star path centred at (x, y) with outer radius r. */
function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

const STRESS_WARM = '#e8862e'; // a stick working hard
const STRESS_HOT = '#e5484d'; // a stick about to snap

/** Blend two #rrggbb colours; t=0 is `from`, t=1 is `to`. */
function mixHex(from, to, t) {
  const f = parseInt(from.slice(1), 16);
  const tt = parseInt(to.slice(1), 16);
  const r = Math.round(((f >> 16) & 255) + (((tt >> 16) & 255) - ((f >> 16) & 255)) * t);
  const g = Math.round(((f >> 8) & 255) + (((tt >> 8) & 255) - ((f >> 8) & 255)) * t);
  const b = Math.round((f & 255) + ((tt & 255) - (f & 255)) * t);
  return `rgb(${r},${g},${b})`;
}

/** The camera for a scene: its per-scene framing, or a neutral 1:1 view. */
export function cameraFor(scene) {
  return CAMERA[scene] ?? { scale: 1, cx: CANVAS_W / 2, cy: CANVAS_H / 2 };
}

/** Apply a camera: world point (cx, cy) lands on the canvas centre. */
export function applyCamera(ctx, camera) {
  ctx.setTransform(
    camera.scale,
    0,
    0,
    camera.scale,
    CANVAS_W / 2 - camera.cx * camera.scale,
    CANVAS_H / 2 - camera.cy * camera.scale,
  );
}

/** The inverse: a point on the canvas back into world coordinates. */
export function screenToWorld(camera, x, y) {
  return {
    x: camera.cx + (x - CANVAS_W / 2) / camera.scale,
    y: camera.cy + (y - CANVAS_H / 2) / camera.scale,
  };
}

/** The sky and the faint construction grid, painted in screen space. */
function drawSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

/** The cliffs and the chasm, painted in world space under the camera. */
function drawTerrain(ctx, world) {
  // The grid is drawn wide and tall in world space so a zoomed camera still
  // sees it across the whole visible frame.
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -200; x <= CANVAS_W + 200; x += 40) {
    ctx.moveTo(x, -200);
    ctx.lineTo(x, CANVAS_H + 300);
  }
  for (let y = -200; y <= CANVAS_H + 300; y += 40) {
    ctx.moveTo(-200, y);
    ctx.lineTo(CANVAS_W + 200, y);
  }
  ctx.stroke();

  // Chasm shadow first, then the two cliff bodies over it. The ground runs
  // well past the bottom of the world so a zoomed camera never sees sky
  // where the cliffs should continue.
  ctx.fillStyle = CHASM_SHADE;
  ctx.fillRect(420, 620, 440, 400);
  ctx.fillStyle = GROUND_FILL;
  ctx.fillRect(0, 620, 420, 400);
  ctx.fillRect(860, 620, 420, 400);
  // Lit top edges on the cliffs and the chasm floor.
  ctx.strokeStyle = GROUND_EDGE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.lineTo(420, 620);
  ctx.moveTo(860, 620);
  ctx.lineTo(1280, 620);
  ctx.moveTo(420, 700);
  ctx.lineTo(860, 700);
  ctx.stroke();
}

/** The golden star the mast must touch, with a soft glow. */
function drawStar(ctx) {
  ctx.save();
  ctx.shadowColor = STAR_FILL;
  ctx.shadowBlur = 18;
  ctx.fillStyle = STAR_FILL;
  starPath(ctx, STAR.x, STAR.y, 26);
  ctx.fill();
  ctx.restore();
}

/** The finish flag on the bridge deck: pole and a pennant pointing home. */
function drawFlag(ctx, flagX) {
  ctx.strokeStyle = '#d8d2c0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(flagX, 620);
  ctx.lineTo(flagX, 572);
  ctx.stroke();
  ctx.fillStyle = FLAG_FILL;
  ctx.beginPath();
  ctx.moveTo(flagX, 572);
  ctx.lineTo(flagX + 34, 580);
  ctx.lineTo(flagX, 590);
  ctx.closePath();
  ctx.fill();
}

/** Every stick, as a thick line in its material's colour — tinted warm, then
 * hot, as its strain approaches the break strain, so force reads on the
 * structure before anything snaps. */
function drawSticks(ctx, world) {
  for (const s of world.sim.sticks) {
    let [fill, edge, width] = materialColors(s.material);
    // Strain is how far the stick has stretched past its rest length,
    // relative to how far it may stretch before it breaks. The solver holds
    // sticks close to rest length (ten passes a step), so the loads it
    // actually reaches top out near 0.12 of break strain — the ramp is
    // scaled to that, and the warmest sticks are the ones carrying the
    // most load: the deck under the ball, the mast under its own weight.
    const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
    const strain = s.rest > 0 ? Math.abs(len - s.rest) / s.rest : 0;
    const load = Math.min(1, strain / s.breakStrain);
    if (load > 0.04) {
      // Past a whisper of load the stick warms to orange, then to red.
      const t = Math.min(1, (load - 0.04) / 0.08);
      fill = t < 0.5 ? mixHex(fill, STRESS_WARM, t * 2) : mixHex(STRESS_WARM, STRESS_HOT, (t - 0.5) * 2);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = edge;
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(s.a.x, s.a.y);
    ctx.lineTo(s.b.x, s.b.y);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(s.a.x, s.a.y);
    ctx.lineTo(s.b.x, s.b.y);
    ctx.stroke();
  }
}

/** Pinned joints read as rivets; free joints as small dark dots. */
function drawJoints(ctx, world) {
  for (const p of world.sim.points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.pinned ? 5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = p.pinned ? PIN_DOT : 'rgba(20,24,32,0.85)';
    ctx.fill();
    if (p.pinned) {
      ctx.strokeStyle = 'rgba(20,24,32,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

/** Every ball and wheel, with a highlight so the roll reads. */
function drawCircles(ctx, world) {
  for (const c of world.sim.circles) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fillStyle = c.kind === 'wheel' ? WHEEL_FILL : BALL_FILL;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = c.kind === 'wheel' ? '#4c5866' : BALL_EDGE;
    ctx.stroke();
    // A small hub dot, so rotation is visible while it rolls.
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(2, c.r * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  }
}

/** The drag in flight: a ghost line from the drag start to the pointer. */
function drawDragGhost(ctx, dragStart, pointer) {
  if (!dragStart || !pointer) return;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(242,237,225,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dragStart.x, dragStart.y);
  ctx.lineTo(pointer.x, pointer.y);
  ctx.stroke();
  ctx.restore();
}

/** The win banner: a pill across the top centre of the canvas. */
function drawBanner(ctx, world) {
  if (!world.banner) return;
  ctx.font = 'bold 26px system-ui, sans-serif';
  const w = ctx.measureText(world.banner).width + 48;
  const x = (CANVAS_W - w) / 2;
  ctx.fillStyle = 'rgba(20,26,36,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, 16, w, 44, 10);
  ctx.fill();
  ctx.strokeStyle = STAR_FILL;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = TEXT_MAIN;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.banner, CANVAS_W / 2, 39);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** The score and parts readouts in the top corners of the canvas. */
function drawReadouts(ctx, world, score, parts) {
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = TEXT_MAIN;
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${score}`, 18, 34);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = TEXT_DIM;
  ctx.fillText(`Parts ${parts}`, 18, 58);
  ctx.textAlign = 'right';
  ctx.fillText(world.scene.toUpperCase(), CANVAS_W - 18, 34);
  ctx.textAlign = 'left';
}

/** Paint one frame: sky in screen space, the world under the camera, then
 * the banner and readouts back in screen space so they never zoom. */
export function drawScene(ctx, world, score, parts, dragStart, pointer, flagX, camera) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawSky(ctx);
  applyCamera(ctx, camera ?? cameraFor(world.scene));
  drawTerrain(ctx, world);
  drawStar(ctx);
  drawFlag(ctx, flagX);
  drawSticks(ctx, world);
  drawJoints(ctx, world);
  drawCircles(ctx, world);
  drawDragGhost(ctx, dragStart, pointer);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawBanner(ctx, world);
  drawReadouts(ctx, world, score, parts);
}
