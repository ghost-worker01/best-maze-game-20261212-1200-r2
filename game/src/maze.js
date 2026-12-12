// maze.js — generation and pathfinding. Recursive-backtracker carving gives long,
// readable corridors; a measured share of extra walls is then knocked through so the
// chart has loops to escape a warden through, instead of one fragile perfect maze.

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's', name: 'north' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w', name: 'east' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n', name: 'south' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e', name: 'west' },
];

export function cellKey(x, y) { return x + ',' + y; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function cellAt(maze, x, y) { return maze.cells[y * maze.cols + x]; }

export function generateMaze(cols, rows, loopShare, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, carved: false });
    }
  }
  const maze = { cols, rows, cells };
  const stack = [cellAt(maze, 0, rows - 1)];
  stack[0].carved = true;
  while (stack.length) {
    const here = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = here.x + d.dx, ny = here.y + d.dy;
      return inBounds(maze, nx, ny) && !cellAt(maze, nx, ny).carved;
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const next = cellAt(maze, here.x + dir.dx, here.y + dir.dy);
    here.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.carved = true;
    stack.push(next);
  }
  // Knock through a share of remaining internal walls: loops are escape routes,
  // and a wrong turn becomes a detour with a price instead of a dead stop.
  let knocked = 0;
  const wanted = Math.floor(cols * rows * loopShare);
  let guard = cols * rows * 8;
  while (knocked < wanted && guard-- > 0) {
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    const dir = DIRS[Math.floor(rng() * 4)];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    const here = cellAt(maze, x, y);
    if (!here.walls[dir.wall]) continue;
    here.walls[dir.wall] = false;
    cellAt(maze, nx, ny).walls[dir.opposite] = false;
    knocked++;
  }
  maze.loopsKnocked = knocked;
  return maze;
}

export function openNeighbors(maze, x, y, blocked) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(cellKey(nx, ny))) continue;
    out.push({ x: nx, y: ny, dir });
  }
  return out;
}

// Breadth-first distances from one cell; `blocked` cells (locked gates) are walls.
export function distancesFrom(maze, sx, sy, blocked) {
  const dist = new Map();
  const queue = [{ x: sx, y: sy }];
  dist.set(cellKey(sx, sy), 0);
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    const d = dist.get(cellKey(here.x, here.y));
    for (const next of openNeighbors(maze, here.x, here.y, blocked)) {
      const k = cellKey(next.x, next.y);
      if (!dist.has(k)) { dist.set(k, d + 1); queue.push(next); }
    }
  }
  return dist;
}

export function findPath(maze, sx, sy, tx, ty, blocked) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Map();
  const queue = [{ x: sx, y: sy }];
  prev.set(cellKey(sx, sy), null);
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    if (here.x === tx && here.y === ty) break;
    for (const next of openNeighbors(maze, here.x, here.y, blocked)) {
      const k = cellKey(next.x, next.y);
      if (!prev.has(k)) { prev.set(k, here); queue.push(next); }
    }
  }
  if (!prev.has(cellKey(tx, ty))) return null;
  const path = [];
  let cursor = { x: tx, y: ty };
  while (cursor) { path.push(cursor); cursor = prev.get(cellKey(cursor.x, cursor.y)); }
  return path.reverse();
}

export function degreeOf(maze, x, y) {
  const cell = cellAt(maze, x, y);
  return DIRS.filter((d) => !cell.walls[d.wall]).length;
}

export function wallCount(maze) {
  let n = 0;
  for (const cell of maze.cells) for (const d of DIRS) if (cell.walls[d.wall]) n++;
  return n;
}
