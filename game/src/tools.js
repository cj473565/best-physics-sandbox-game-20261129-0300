// Bridgewright tools: what the mouse and keyboard do.
// One tool is active at a time. Beam and rope drag a line between two
// points and snap its ends to nearby parts; box, ball and wheel drop
// one piece where you click; pin anchors a point to the world; grab
// drags any point around; eraser removes the nearest part. Keys 1-8
// pick tools, Space pauses, C clears, R resets the challenge.

import { MATERIALS, BOX, BALL, WHEEL } from './config.js';
import { makePoint } from './physics.js';

export const TOOLS = [
  { id: 'beam', name: 'Beam', key: '1', hint: 'Drag between two points to build a wooden beam' },
  { id: 'box', name: 'Box', key: '2', hint: 'Click to drop a wooden box' },
  { id: 'ball', name: 'Ball', key: '3', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', name: 'Wheel', key: '4', hint: 'Click to drop a rolling wheel' },
  { id: 'rope', name: 'Rope', key: '5', hint: 'Drag between two points to hang a rope' },
  { id: 'pin', name: 'Pin', key: '6', hint: 'Click to anchor a point to the world' },
  { id: 'grab', name: 'Grab', key: '7', hint: 'Drag any part around' },
  { id: 'eraser', name: 'Eraser', key: '8', hint: 'Click a part to remove it' },
];

const SNAP = 26;

export class Tools {
  constructor(world) {
    this.world = world;
    this.active = 'beam';
    this.material = 'wood';
    this.dragStart = null;
    this.dragPoint = null;
    this.grabbed = null;
    this.mouse = { x: 0, y: 0, down: false };
  }

  setTool(id) {
    this.active = id;
    this.dragStart = null;
    this.grabbed = null;
  }

  nearestPoint(x, y, maxDist = SNAP) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.world.engine.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  nearestStick(x, y, maxDist = 14) {
    let best = null;
    let bestD = maxDist;
    for (const s of this.world.engine.sticks) {
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  onDown(x, y) {
    this.mouse.down = true;
    this.mouse.x = x;
    this.mouse.y = y;
    const w = this.world;
    if (this.active === 'box') {
      w.spawnBox(x, y, BOX.size, 'wood');
    } else if (this.active === 'ball') {
      w.spawnBall(x, y);
    } else if (this.active === 'wheel') {
      w.spawnWheel(x, y);
    } else if (this.active === 'pin') {
      w.spawnPin(x, y);
    } else if (this.active === 'grab') {
      this.grabbed = this.nearestPoint(x, y, 40);
    } else if (this.active === 'eraser') {
      const p = this.nearestPoint(x, y, 30);
      if (p) {
        w.engine.removePoint(p);
      } else {
        const s = this.nearestStick(x, y, 20);
        if (s) w.engine.removeStick(s);
      }
    } else if (this.active === 'beam' || this.active === 'rope') {
      this.dragStart = { x, y };
      this.dragPoint = this.nearestPoint(x, y);
    }
  }

  onMove(x, y) {
    this.mouse.x = x;
    this.mouse.y = y;
    if (this.grabbed) {
      this.grabbed.x = x;
      this.grabbed.y = y;
      this.grabbed.ox = x;
      this.grabbed.oy = y;
    }
  }

  onUp(x, y) {
    this.mouse.down = false;
    if (this.dragStart && (this.active === 'beam' || this.active === 'rope')) {
      const startP = this.dragPoint ?? this.world.engine.addPoint(makePoint(this.dragStart.x, this.dragStart.y));
      const endP = this.nearestPoint(x, y) ?? this.world.engine.addPoint(makePoint(x, y));
      const len = Math.hypot(endP.x - startP.x, endP.y - startP.y);
      if (len > 14 && startP !== endP) {
        const mat = this.active === 'rope' ? 'rope' : this.material;
        this.world.spawnBeamBetween(startP, endP, mat);
      }
    }
    this.dragStart = null;
    this.dragPoint = null;
    this.grabbed = null;
  }

  onKey(key) {
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) {
      this.setTool(tool.id);
      return tool.id;
    }
    return null;
  }
}
