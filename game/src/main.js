// Bridgewright — the browser entry: canvas, toolbar, mouse, and the game loop.
// The page holds a 1280x720 canvas, a toolbar of build tools, a material
// picker, challenge buttons, and a goal line. A `?scene=` query picks a demo
// scene, which pre-steps synchronously so the first painted frame already
// shows the settled state — that is what the screenshots capture.

import { CANVAS_H, CANVAS_W, CHALLENGES, DEMO_STEPS, FLAG_X } from './config.js';
import { cameraFor, drawScene, screenToWorld } from './render.js';
import {
  TOOL_MATERIALS,
  TOOLS,
  createToolState,
  toolCancelDrag,
  toolMouseDown,
  toolMouseUp,
} from './tools.js';
import { clearBuilt, loadScene, partsCount, stepWorld } from './world.js';
import { createWorld } from './world.js';

const canvas = document.getElementById('playfield');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const world = createWorld();
const tools = createToolState();
let pointer = null;
let challenge = 'bridge';
// The camera view: each scene starts framed on its own action (see CAMERA),
// and the player may zoom with the wheel and press F to reframe. The view is
// a copy, so zooming never rewrites the scene's default framing.
let view = cameraFor('bridge');

/** Reset the view to the current scene's default framing. */
function fitView() {
  view = { ...cameraFor(challenge) };
}

/** The canvas position of a mouse event, in game coordinates. The canvas
 * may be drawn smaller than its 1280x720 backing store, and the camera may
 * be zoomed, so both scales are undone here. */
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  const sx = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
  const sy = ((event.clientY - rect.top) / rect.height) * CANVAS_H;
  return screenToWorld(view, sx, sy);
}

/** The toolbar: one button per tool, plus the material picker. */
function buildToolbar() {
  const bar = document.getElementById('toolbar');
  for (const t of TOOLS) {
    const btn = document.createElement('button');
    btn.textContent = t.label;
    btn.dataset.tool = t.id;
    btn.title = t.hint;
    btn.addEventListener('click', () => {
      tools.tool = t.id;
      tools.dragStart = null;
      refreshToolbar();
      document.getElementById('hint').textContent = t.hint;
    });
    bar.appendChild(btn);
  }
  const mat = document.getElementById('material');
  for (const m of TOOL_MATERIALS) {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m[0].toUpperCase() + m.slice(1);
    mat.appendChild(opt);
  }
  mat.addEventListener('change', () => {
    tools.material = mat.value;
  });
}

/** Highlight the active tool button. */
function refreshToolbar() {
  for (const btn of document.querySelectorAll('#toolbar button')) {
    btn.classList.toggle('active', btn.dataset.tool === tools.tool);
  }
}

/** The challenge buttons: switching loads that challenge's demo scene. */
function buildChallenges() {
  const row = document.getElementById('challenges');
  for (const id of Object.keys(CHALLENGES)) {
    const btn = document.createElement('button');
    btn.textContent = id[0].toUpperCase() + id.slice(1);
    btn.dataset.challenge = id;
    btn.addEventListener('click', () => setChallenge(id));
    row.appendChild(btn);
  }
}

/** Switch challenge: load its scene, reframe the camera, update the goal line and buttons. */
function setChallenge(id) {
  challenge = id;
  fitView();
  loadScene(world, id);
  document.getElementById('goal').textContent = CHALLENGES[id].goal;
  for (const btn of document.querySelectorAll('#challenges button')) {
    btn.classList.toggle('active', btn.dataset.challenge === id);
  }
}

function buildButtons() {
  document.getElementById('clear').addEventListener('click', () => {
    clearBuilt(world);
    world.won = false;
    world.banner = '';
    world.score = 0;
  });
  document.getElementById('reset').addEventListener('click', () => {
    setChallenge(challenge);
  });
}

function buildMouse() {
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPos(event);
    pointer = p;
    toolMouseDown(tools, world, p.x, p.y);
  });
  canvas.addEventListener('mousemove', (event) => {
    pointer = canvasPos(event);
  });
  canvas.addEventListener('mouseup', (event) => {
    const p = canvasPos(event);
    pointer = p;
    toolMouseUp(tools, world, p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => {
    pointer = null;
    toolCancelDrag(tools);
  });
  // Wheel zoom: zoom toward the pointer, clamped so the world never flips
  // inside out or shrinks to a dot. F reframes the current scene.
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const before = canvasPos(event);
      view.scale = Math.min(3, Math.max(0.8, view.scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15)));
      const after = canvasPos(event);
      // Keep the world point under the pointer still under the pointer.
      view.cx += before.x - after.x;
      view.cy += before.y - after.y;
      pointer = canvasPos(event);
    },
    { passive: false },
  );
  window.addEventListener('keydown', (event) => {
    if (event.key === 'f' || event.key === 'F') fitView();
  });
}

/** The frame loop: one physics tick, then paint. */
function frame() {
  stepWorld(world);
  drawScene(ctx, world, world.score, partsCount(world), tools.dragStart, pointer, FLAG_X, view);
  requestAnimationFrame(frame);
}

/** Pick the opening scene from `?scene=`, defaulting to the bridge challenge. */
function openingScene() {
  const name = new URLSearchParams(window.location.search).get('scene');
  if (name === 'bridge' || name === 'tower' || name === 'knockdown' || name === 'sandbox') {
    return name;
  }
  return 'bridge';
}

buildToolbar();
buildChallenges();
buildButtons();
buildMouse();
refreshToolbar();
const first = openingScene();
setChallenge(first);
// Pre-step synchronously: the first painted frame is the settled state.
for (let i = 0; i < (DEMO_STEPS[first] ?? 100); i++) stepWorld(world);
requestAnimationFrame(frame);
