// Bridgewright — build tools: the toolbar's tools and how the mouse drives them.
// A tool is either a click tool (pin, ball, box, erase act where the mouse goes
// down) or a drag tool (beam and rope draw a link from where the drag started
// to where it ends). This module owns the drag state; the world module owns
// what each tool does to the simulation.

import { toolBall, toolBeam, toolBox, toolErase, toolPin, toolRope } from './world.js';

/** The toolbar's tools, in the order they show: id, label, and a hint line. */
export const TOOLS = [
  { id: 'pin', label: 'Pin', hint: 'Click to anchor a point in place.' },
  { id: 'beam', label: 'Beam', hint: 'Drag between two points to join them.' },
  { id: 'rope', label: 'Rope', hint: 'Drag to hang a rope between two points.' },
  { id: 'ball', label: 'Ball', hint: 'Click to drop a ball.' },
  { id: 'box', label: 'Box', hint: 'Click to drop a square frame.' },
  { id: 'erase', label: 'Erase', hint: 'Click a part to remove it.' },
];

/** The materials the beam tool can lay down. */
export const TOOL_MATERIALS = ['wood', 'steel', 'stone'];

/** Fresh interaction state: the active tool, its material, and any drag in flight. */
export function createToolState() {
  return { tool: 'beam', material: 'wood', dragStart: null };
}

/** The drag tools are the ones that draw a link between two spots. */
export function isDragTool(toolId) {
  return toolId === 'beam' || toolId === 'rope';
}

/** Mouse down: start a drag, or fire a click tool at once. */
export function toolMouseDown(state, world, x, y) {
  if (isDragTool(state.tool)) {
    state.dragStart = { x, y };
    return;
  }
  if (state.tool === 'pin') toolPin(world, x, y);
  else if (state.tool === 'ball') toolBall(world, x, y);
  else if (state.tool === 'box') toolBox(world, x, y);
  else if (state.tool === 'erase') toolErase(world, x, y);
}

/** Mouse up: finish a drag by laying the link down. */
export function toolMouseUp(state, world, x, y) {
  if (!state.dragStart) return;
  const { x: x0, y: y0 } = state.dragStart;
  state.dragStart = null;
  if (Math.hypot(x - x0, y - y0) < 6) return; // a tap is not a link
  if (state.tool === 'beam') toolBeam(world, x0, y0, x, y, state.material);
  else if (state.tool === 'rope') toolRope(world, x0, y0, x, y);
}

/** Cancel a drag in flight (the pointer left the canvas). */
export function toolCancelDrag(state) {
  state.dragStart = null;
}
