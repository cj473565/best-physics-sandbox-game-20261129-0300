// Bridgewright entry point: the loop, the DOM, the demo scenes.
// The canvas is 1280x720. The toolbar and challenge tabs are DOM so
// they stay crisp; the canvas holds the world. A ?scene= bridge,
// tower, knockdown or sandbox query builds a ready-made scene and
// lets it run, so screenshots show the game mid-play.

import { World } from './world.js';
import { Tools, TOOLS } from './tools.js';
import { Renderer } from './render.js';
import { makeStick, makePoint } from './physics.js';
import { CHALLENGES, WORLD, CLIFF, STAR, TOWER, BOX } from './config.js';

const canvas = document.getElementById('play');
const world = new World();
const tools = new Tools(world);
const renderer = new Renderer(canvas);

let paused = false;
let scene = new URLSearchParams(location.search).get('scene') || 'bridge';

// ---- toolbar ----

const toolbar = document.getElementById('toolbar');
for (const tool of TOOLS) {
  const btn = document.createElement('button');
  btn.className = 'tool';
  btn.dataset.tool = tool.id;
  btn.innerHTML = `<b>${tool.key}</b> ${tool.name}`;
  btn.title = tool.hint;
  btn.addEventListener('click', () => selectTool(tool.id));
  toolbar.appendChild(btn);
}
const materialSelect = document.getElementById('material');
materialSelect.addEventListener('change', (e) => {
  tools.material = e.target.value;
});

function selectTool(id) {
  tools.setTool(id);
  for (const btn of toolbar.querySelectorAll('.tool')) {
    btn.classList.toggle('active', btn.dataset.tool === id);
  }
  document.getElementById('hint').textContent = TOOLS.find((t) => t.id === id).hint;
}
selectTool('beam');

// ---- challenge tabs ----

const tabs = document.getElementById('challenges');
CHALLENGES.forEach((c, i) => {
  const btn = document.createElement('button');
  btn.className = 'challenge';
  btn.textContent = `${i + 1}. ${c.name}`;
  btn.addEventListener('click', () => selectChallenge(i));
  tabs.appendChild(btn);
});

function selectChallenge(i) {
  world.setChallenge(i);
  for (const [j, btn] of [...tabs.children].entries()) {
    btn.classList.toggle('active', j === i);
  }
  document.getElementById('goal').textContent = world.challenge.goal;
  updateScore();
  if (world.challenge.id === 'bridge' && !world.runner) world.buildRunner();
}
selectChallenge(0);

// ---- buttons ----

document.getElementById('roll').addEventListener('click', () => {
  if (!world.runner) world.buildRunner();
  world.setChallenge(0);
  world.runnerRolling = true;
});
document.getElementById('pause').addEventListener('click', () => {
  paused = !paused;
  document.getElementById('pause').textContent = paused ? '▶ Play' : '⏸ Pause';
});
document.getElementById('gravity').addEventListener('input', (e) => {
  world.engine.gravity = Number(e.target.value);
  document.getElementById('gravity-value').textContent = `${Number(e.target.value).toFixed(2)}×`;
});
document.getElementById('wind').addEventListener('click', () => {
  world.engine.wind = world.engine.wind === 0 ? 0.12 : 0;
  document.getElementById('wind').classList.toggle('active', world.engine.wind !== 0);
});
document.getElementById('clear').addEventListener('click', () => {
  world.clearPlayerParts();
  updateScore();
});
document.getElementById('reset').addEventListener('click', () => {
  world.resetChallenge();
  updateScore();
});
document.getElementById('knockdown').addEventListener('click', () => {
  if (world.knockdownBalls <= 0) return;
  world.knockdownBalls -= 1;
  world.spawnBall(240, 120);
  updateScore();
});

function updateScore() {
  document.getElementById('score').textContent = `Score ${world.score} · Parts ${world.partsUsed} · Balls left ${world.knockdownBalls}`;
  for (const [j, btn] of [...tabs.children].entries()) {
    const c = CHALLENGES[j];
    btn.classList.toggle('done', world.won[c.id]);
  }
}

// ---- mouse and keys ----

function toWorld(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * WORLD.width,
    y: ((e.clientY - rect.top) / rect.height) * WORLD.height,
  };
}

canvas.addEventListener('mousedown', (e) => {
  const p = toWorld(e);
  tools.onDown(p.x, p.y);
});
canvas.addEventListener('mousemove', (e) => {
  const p = toWorld(e);
  tools.onMove(p.x, p.y);
});
window.addEventListener('mouseup', (e) => {
  const p = toWorld(e);
  tools.onUp(p.x, p.y);
});
window.addEventListener('keydown', (e) => {
  if (e.key === ' ') {
    e.preventDefault();
    document.getElementById('pause').click();
  } else if (e.key === 'c' || e.key === 'C') {
    document.getElementById('clear').click();
  } else if (e.key === 'r' || e.key === 'R') {
    document.getElementById('reset').click();
  } else {
    const picked = tools.onKey(e.key);
    if (picked) selectTool(picked);
  }
});

// ---- demo scenes for screenshots (?scene=...) ----

function demoBridge() {
  // A wooden under-slung truss: the deck runs level with the cliff
  // tops and the truss hangs below it, so the ball rolls on a clean
  // deck and nothing stands in its way.
  selectChallenge(0);
  const deckY = 618;
  const lowY = 676;
  const span = CLIFF.rightStart - CLIFF.leftEnd;
  const n = 7;
  const deckPts = [];
  const lowPts = [];
  for (let i = 0; i <= n; i++) {
    const x = CLIFF.leftEnd + (span * i) / n;
    const d = world.engine.addPoint(makePoint(x, deckY, i === 0 || i === n));
    // The low chord's ends are pinned to the cliff faces too, or the
    // whole truss sags into a catenary and the deck slopes backward
    // under the ball.
    const l = world.engine.addPoint(makePoint(x, lowY, i === 0 || i === n));
    deckPts.push(d);
    lowPts.push(l);
  }
  for (let i = 0; i < n; i++) {
    world.engine.addStick(makeStick(deckPts[i], deckPts[i + 1], 'wood'));
    world.engine.addStick(makeStick(lowPts[i], lowPts[i + 1], 'wood'));
    // No vertical in the entrance or exit bay: a post standing in
    // the ball's path blocks it and the motor keeps pushing. The
    // diagonals carry those bays.
    if (i > 0 && i < n - 1) world.engine.addStick(makeStick(deckPts[i], lowPts[i], 'wood'));
    // The diagonals that start at the entrance and exit deck points
    // are left out: their ends sit right where the ball rolls on, and
    // it trips on them.
    if (i > 0) world.engine.addStick(makeStick(deckPts[i], lowPts[i + 1], 'wood'));
    if (i < n - 1) world.engine.addStick(makeStick(lowPts[i], deckPts[i + 1], 'wood'));
  }
  world.buildRunner();
  world.runnerRolling = true;
  world.partsUsed += 5 * n;
}

function demoTower() {
  selectChallenge(1);
  // A beam mast rising out of the chasm to the star: two columns,
  // rungs and diagonals, its feet pinned to the chasm floor, a ball
  // resting on the top rung touching the star, so the win banner
  // shows. Beams share their endpoints, so the mast stands.
  const step = 40;
  const levels = 14;
  const left = [];
  const right = [];
  for (let i = 0; i < levels; i++) {
    const y = 700 - i * step;
    const pinned = i === 0;
    left.push(world.engine.addPoint(makePoint(600, y, pinned)));
    right.push(world.engine.addPoint(makePoint(680, y, pinned)));
  }
  for (let i = 0; i < levels; i++) {
    world.engine.addStick(makeStick(left[i], right[i], 'wood'));
    if (i < levels - 1) {
      world.engine.addStick(makeStick(left[i], left[i + 1], 'wood'));
      world.engine.addStick(makeStick(right[i], right[i + 1], 'wood'));
      world.engine.addStick(makeStick(left[i], right[i + 1], 'wood'));
      world.engine.addStick(makeStick(right[i], left[i + 1], 'wood'));
    }
  }
  world.spawnBall(640, 144);
  world.partsUsed += 4 * levels;
}

function demoKnockdown() {
  selectChallenge(2);
  // Two balls already in flight toward the truss tower, so the
  // screenshot catches the tower mid-topple.
  for (const [x, y, vx] of [[700, 480, 14], [760, 520, 13]]) {
    world.spawnBall(x, y);
    const ball = world.balls[world.balls.length - 1];
    ball.ox = ball.x - vx;
    ball.oy = ball.y + 2;
  }
  world.knockdownBalls = 1;
}

function demoSandbox() {
  selectChallenge(0);
  // Free play: one box resting on the cliff, an A-frame crane of
  // beams, a ball hanging from a rope, a wheel.
  world.spawnBox(220, 598, BOX.size, 'wood');
  const a = world.engine.addPoint(makePoint(700, 620));
  const b = world.engine.addPoint(makePoint(820, 620));
  const peak = world.engine.addPoint(makePoint(760, 420));
  world.engine.addStick(makeStick(a, peak, 'wood'));
  world.engine.addStick(makeStick(b, peak, 'wood'));
  world.engine.addStick(makeStick(a, b, 'wood'));
  const pin = world.spawnPin(900, 300);
  const ball = world.spawnBall(900, 420);
  world.engine.addStick(makeStick(pin, ball, 'rope'));
  world.spawnWheel(620, 598);
}

if (scene === 'bridge') demoBridge();
else if (scene === 'tower') demoTower();
else if (scene === 'knockdown') demoKnockdown();
else demoSandbox();
updateScore();

// Let the scene run ahead before the first frame, so the page opens
// on the game mid-play instead of on a still life: the ball partway
// over the bridge, the tower's ball touching the star, the knockdown
// ball in flight. A headless screenshot also catches it this way,
// whatever frame rate the browser manages.
const PRE_STEPS = { bridge: 500, tower: 120, knockdown: 150, sandbox: 100 };
for (let i = 0; i < (PRE_STEPS[scene] ?? 100); i++) world.step();
updateScore();

// ---- the loop ----

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (!paused) {
    const steps = Math.max(1, Math.round(dt / 16.7));
    for (let i = 0; i < steps; i++) world.step();
  }
  const preview =
    tools.dragStart && (tools.active === 'beam' || tools.active === 'rope')
      ? { x1: tools.dragStart.x, y1: tools.dragStart.y, x2: tools.mouse.x, y2: tools.mouse.y }
      : null;
  renderer.draw(world, tools, preview);
  updateScore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
