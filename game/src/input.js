// input.js — keyboard and mouse, both first-class: WASD/arrows walk the corridors,
// a mouse click pathfinds through explored and unexplored alike (gates permitting),
// tool boxes are clickable, and every shortcut is printed in the footer census.

import { MAZE_BOX, MAP_BOX, VIEW } from './config.js';
import { TOOL_ZONES } from './hud.js';
import { mazeGeometry } from './render.js';
import { altDirectionFor, altSprintHeld } from './access.js';

// Keys the browser would otherwise scroll or focus with while a panel is up.
const PANEL_KEYS = new Set(['KeyJ', 'KeyO', 'KeyG', 'Comma', 'Period']);

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function attachInput(canvas, game) {
  const held = new Set();
  game.held = held;

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code] || event.code === 'Space' || PANEL_KEYS.has(event.code)) {
      event.preventDefault();
    }
    if (altDirectionFor(event.code, game.access)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    game.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = toCanvas(event);
    const geo = mazeGeometry(game.state);
    const cx = Math.floor((point.x - geo.x) / geo.cell);
    const cy = Math.floor((point.y - geo.y) / geo.cell);
    game.hoverCell = cx >= 0 && cy >= 0 && cx < game.state.maze.cols && cy < game.state.maze.rows
      ? { x: cx, y: cy } : null;
  });

  canvas.addEventListener('click', (event) => {
    const point = toCanvas(event);
    game.onClick(point, cellAtPoint(game, point));
  });
}

export function cellAtPoint(game, point) {
  const geo = mazeGeometry(game.state);
  if (point.x >= MAZE_BOX.x - 8 && point.x <= MAZE_BOX.x + MAZE_BOX.w + 8 &&
      point.y >= MAZE_BOX.y - 8 && point.y <= MAZE_BOX.y + MAZE_BOX.h + 8) {
    const cx = Math.floor((point.x - geo.x) / geo.cell);
    const cy = Math.floor((point.y - geo.y) / geo.cell);
    if (cx >= 0 && cy >= 0 && cx < game.state.maze.cols && cy < game.state.maze.rows) return { x: cx, y: cy };
    return null;
  }
  const cw = MAP_BOX.w / game.state.maze.cols;
  const ch = MAP_BOX.h / game.state.maze.rows;
  const cx = Math.floor((point.x - MAP_BOX.x) / cw);
  const cy = Math.floor((point.y - (MAP_BOX.y + 22)) / ch);
  if (cx >= 0 && cy >= 0 && cx < game.state.maze.cols && cy < game.state.maze.rows) return { x: cx, y: cy };
  return null;
}

export function toolAtPoint(point) {
  for (const zone of TOOL_ZONES) {
    if (point.x >= zone.x && point.x <= zone.x + zone.w &&
        point.y >= zone.y - 34 && point.y <= zone.y - 34 + zone.h) return zone.id;
  }
  return null;
}

export function heldDirection(held, accessPrefs) {
  let dx = 0, dy = 0;
  for (const code of held) {
    const dir = KEY_DIRS[code] || altDirectionFor(code, accessPrefs);
    if (dir) { dx += dir[0]; dy += dir[1]; }
  }
  // Diagonal alternative keys can sum past one step; normalise by length so
  // every scheme walks at the same honest speed in every direction.
  const length = Math.hypot(dx, dy);
  if (length > 1) { dx /= length; dy /= length; }
  return { dx, dy };
}

export function sprintHeld(held, accessPrefs) {
  if (held.has('ShiftLeft') || held.has('ShiftRight')) return true;
  return altSprintHeld(held, accessPrefs);
}

export function describeControls(accessPrefs) {
  const base = 'WASD / arrows walk · SHIFT sprint · 1 flare · 2 chalk · 3 rope · SPACE anchor';
  const panels = 'J journal · G ghost trail · O accessibility · C palette · F calm flashes · Y alt keys';
  if (accessPrefs && accessPrefs.altKeys) {
    return base + ' · H/I/K/L and numpad also walk · ' + panels;
  }
  return base + ' · ' + panels;
}
