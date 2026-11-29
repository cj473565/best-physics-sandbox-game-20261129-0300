// Bridgewright rendering: everything the player sees.
// Sky, hills and cliffs first, then the ground, the star and the
// flag, then sticks coloured by how stressed they are, boxes, balls,
// wheels with spokes, pins, particles, and the drag preview line.
// The HUD (toolbar, challenge tabs, score) is DOM in index.html;
// this file only paints the canvas.

import { WORLD, GROUND, MATERIALS, STAR, FLAG, TOWER } from './config.js';

function stressColor(stick) {
  const mat = MATERIALS[stick.material];
  const ratio = Math.min(1, stick.strain / mat.breakStrain);
  if (ratio < 0.45) return mat.color;
  if (ratio < 0.8) return '#d8a13a';
  return '#d84a3a';
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(world, tools, preview) {
    const ctx = this.ctx;
    const W = WORLD.width;
    const H = WORLD.height;
    ctx.clearRect(0, 0, W, H);
    this.drawSky(ctx, W, H, world.time);
    this.drawGround(ctx);
    this.drawStar(ctx, world);
    this.drawFlag(ctx);
    this.drawSticks(ctx, world);
    this.drawBoxes(ctx, world);
    this.drawCircles(ctx, world);
    this.drawPins(ctx, world);
    this.drawParticles(ctx, world);
    if (preview) this.drawPreview(ctx, preview);
    this.drawBanner(ctx, world);
  }

  drawSky(ctx, W, H, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#7ec3e8');
    sky.addColorStop(0.55, '#bfe3f2');
    sky.addColorStop(1, '#e8f3d8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Sun and drifting clouds.
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(1080, 90, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i++) {
      const cx = ((time * 0.15 + i * 430) % (W + 260)) - 130;
      const cy = 70 + i * 46;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40, cy + 8, 44, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#9dc08a';
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.quadraticCurveTo(220, 520, 430, 620);
    ctx.quadraticCurveTo(640, 700, 850, 620);
    ctx.quadraticCurveTo(1080, 530, 1280, 620);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
  }

  drawGround(ctx) {
    // Chasm walls and cliff tops.
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(430, 620, 420, 100);
    ctx.fillStyle = '#7d5a38';
    ctx.fillRect(0, 620, 430, 100);
    ctx.fillRect(850, 620, 430, 100);
    // Grass caps.
    ctx.fillStyle = '#5da24a';
    ctx.fillRect(0, 612, 430, 10);
    ctx.fillRect(850, 612, 430, 10);
    ctx.fillStyle = '#4c8a3c';
    for (let x = 8; x < 420; x += 26) {
      ctx.fillRect(x, 604, 4, 10);
    }
    for (let x = 858; x < 1270; x += 26) {
      ctx.fillRect(x, 604, 4, 10);
    }
    // Chasm floor.
    ctx.fillStyle = '#3f6d8e';
    ctx.fillRect(430, 700, 420, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(470, 706, 90, 3);
    ctx.fillRect(640, 710, 120, 3);
  }

  drawStar(ctx, world) {
    const { x, y, r } = STAR;
    const pulse = 1 + Math.sin(world.time / 25) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#d9a400';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#7a5b00';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REACH ME', x, y + r + 18);
  }

  drawFlag(ctx) {
    const { x, y } = FLAG;
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 64);
    ctx.stroke();
    ctx.fillStyle = '#2f9e44';
    ctx.beginPath();
    ctx.moveTo(x, y - 64);
    ctx.lineTo(x + 42, y - 52);
    ctx.lineTo(x, y - 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b2b2b';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FINISH', x + 4, y + 18);
  }

  drawSticks(ctx, world) {
    for (const s of world.engine.sticks) {
      if (s.broken) continue;
      const mat = MATERIALS[s.material];
      ctx.strokeStyle = stressColor(s);
      ctx.lineWidth = mat.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.stroke();
      if (s.material === 'wood') {
        ctx.strokeStyle = mat.edge;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(s.a.x, s.a.y);
        ctx.lineTo(s.b.x, s.b.y);
        ctx.stroke();
      }
    }
    // Joints.
    ctx.fillStyle = '#5b3a1e';
    for (const s of world.engine.sticks) {
      if (s.broken) continue;
      ctx.beginPath();
      ctx.arc(s.a.x, s.a.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s.b.x, s.b.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBoxes(ctx, world) {
    for (const box of world.boxes) {
      const [p0, p1, p2, p3] = box.points;
      const mat = MATERIALS[box.material];
      ctx.fillStyle = mat.color;
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cross grain on wooden boxes.
      if (box.material === 'wood') {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1;
        const cx = (p0.x + p2.x) / 2;
        const cy = (p0.y + p2.y) / 2;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawCircles(ctx, world) {
    for (const c of world.balls) {
      ctx.fillStyle = c.color;
      ctx.strokeStyle = '#8f2a20';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(c.x - 5, c.y - 6, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const w of world.wheels) {
      ctx.fillStyle = w.color;
      ctx.strokeStyle = '#141419';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Spokes turn with travel.
      const spin = (w.x - w.ox) / w.r;
      w.angle = (w.angle ?? 0) + spin;
      ctx.strokeStyle = '#c8c8d0';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = w.angle + (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(w.x - Math.cos(a) * (w.r - 3), w.y - Math.sin(a) * (w.r - 3));
        ctx.lineTo(w.x + Math.cos(a) * (w.r - 3), w.y + Math.sin(a) * (w.r - 3));
        ctx.stroke();
      }
      ctx.fillStyle = '#8a8a96';
      ctx.beginPath();
      ctx.arc(w.x, w.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPins(ctx, world) {
    for (const p of world.pins) {
      ctx.fillStyle = '#e8b400';
      ctx.strokeStyle = '#7a5b00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7a5b00';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawParticles(ctx, world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / 40);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawPreview(ctx, preview) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(preview.x1, preview.y1);
    ctx.lineTo(preview.x2, preview.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(preview.x1, preview.y1, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBanner(ctx, world) {
    if (!world.message) return;
    const age = world.time - world.messageAt;
    if (age > 240) return;
    ctx.globalAlpha = age > 200 ? (240 - age) / 40 : 1;
    ctx.fillStyle = 'rgba(20,40,20,0.85)';
    ctx.fillRect(340, 26, 600, 44);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, 640, 55);
    ctx.globalAlpha = 1;
  }
}
