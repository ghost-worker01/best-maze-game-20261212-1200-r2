// world.js — one run of one depth: where the keys, gates, wardens, pearls, relics,
// sluice currents and the Brine Tide sit, and how they move. Placement is solved,
// not sprinkled: each key is proven reachable before its gate, each gate sits on the
// true solution, so a chart is always finishable and always worth detouring in.

import { DEPTHS, KEY_KINDS, RELIC_NAMES, WARDEN_NAMES } from './config.js';
import { cellKey, degreeOf, distancesFrom, findPath, generateMaze } from './maze.js';
import { rngFor, shuffled } from './random.js';

export function lockedGateCells(state) {
  const blocked = new Set();
  for (const gate of state.gates) if (!gate.open) blocked.add(cellKey(gate.x, gate.y));
  return blocked;
}

function farCells(maze, dist, taken, count, rng, preferDeadEnds) {
  const candidates = [];
  for (const [key, d] of dist) {
    if (taken.has(key) || d < 6) continue;
    const [x, y] = key.split(',').map(Number);
    const dead = degreeOf(maze, x, y) === 1;
    candidates.push({ x, y, d, score: d + (preferDeadEnds && dead ? 14 : 0) + rng() * 6 });
  }
  candidates.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (chosen.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 5)) continue;
    chosen.push(c); taken.add(cellKey(c.x, c.y));
  }
  return chosen;
}

export function createRun(depthIndex, seed) {
  const depth = DEPTHS[depthIndex];
  const rng = rngFor(depthIndex, seed);
  const maze = generateMaze(depth.cols, depth.rows, depth.loops, rng);
  const start = { x: 0, y: depth.rows - 1 };
  const exit = { x: depth.cols - 1, y: 0 };
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y, null);
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);

  // Three gates stand ON the solution at a third, three-fifths and four-fifths of it.
  const gates = KEY_KINDS.map((kind, i) => {
    const at = solution[Math.floor(solution.length * [0.3, 0.58, 0.82][i])];
    taken.add(cellKey(at.x, at.y));
    return { ...kind, x: at.x, y: at.y, open: false, index: i };
  });

  // Each key hides in the region reachable with its own and later gates still locked:
  // the detour is mandatory, the chart is never impossible.
  const keys = gates.map((gate, i) => {
    const blocked = new Set(gates.slice(i).map((g) => cellKey(g.x, g.y)));
    const dist = distancesFrom(maze, start.x, start.y, blocked);
    const spot = farCells(maze, dist, taken, 1, rng, true)[0] || { x: 1, y: depth.rows - 1 };
    taken.add(cellKey(spot.x, spot.y));
    return { ...KEY_KINDS[i], x: spot.x, y: spot.y, held: false, index: i };
  });

  const openDist = distancesFrom(maze, start.x, start.y, null);
  const relics = farCells(maze, openDist, taken, 3, rng, true)
    .map((spot, i) => ({ x: spot.x, y: spot.y, name: RELIC_NAMES[i], taken: false }));
  const oils = farCells(maze, openDist, taken, 4, rng, false)
    .map((spot) => ({ x: spot.x, y: spot.y, taken: false }));
  const flares = farCells(maze, openDist, taken, 3, rng, false)
    .map((spot) => ({ x: spot.x, y: spot.y, taken: false }));

  const pearlCells = shuffled(rng, maze.cells.filter((c) => !taken.has(cellKey(c.x, c.y))));
  const pearls = pearlCells.slice(0, Math.round(depth.cols * depth.rows * 0.16))
    .map((c) => ({ x: c.x, y: c.y, taken: false }));

  // Sluice currents: open corridors where the water itself pushes you one way.
  const currents = [];
  for (const cell of shuffled(rng, maze.cells)) {
    if (currents.length >= 10 + depthIndex) break;
    if (taken.has(cellKey(cell.x, cell.y))) continue;
    const open = ['n', 'e', 's', 'w'].filter((w) => !cell.walls[w]);
    if (open.length !== 2) continue;
    const dirName = open[Math.floor(rng() * open.length)];
    const vec = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[dirName];
    currents.push({ x: cell.x, y: cell.y, dx: vec[0], dy: vec[1] });
    taken.add(cellKey(cell.x, cell.y));
  }

  const wardenSpots = farCells(maze, openDist, new Set(taken), depth.wardens, rng, false);
  const wardens = wardenSpots.map((spot, i) => ({
    name: WARDEN_NAMES[i % WARDEN_NAMES.length],
    x: spot.x + 0.5, y: spot.y + 0.5, home: { x: spot.x, y: spot.y },
    path: [], waypoint: null, mode: 'PATROL', speed: 1.55 + depthIndex * 0.09 + i * 0.06,
    distance: 99, repath: rng() * 0.5,
  }));

  return {
    depthIndex, depth, seed, maze, start, exit, solution, gates, keys, relics,
    oils, flares, pearls, currents, wardens,
    player: { x: start.x + 0.5, y: start.y + 0.5, vx: 0, vy: 0, face: 1, walkPhase: 0 },
    explored: new Set(), visited: new Set([cellKey(start.x, start.y)]),
    trail: [{ x: start.x, y: start.y }], chalk: [], anchor: { x: start.x, y: start.y },
    time: 0, steps: 0, score: 0, combo: 1, comboTimer: 0, bestCombo: 1,
    hearts: 3, hits: 0, oil: 100, stamina: 100,
    pearlsTaken: 0, relicsTaken: 0, keysHeld: 0, gatesOpened: 0,
    inventory: { flare: 2, chalk: 6, rope: 2 },
    tideClock: depth.tideCycle, surging: false, surgeLeft: 0, surgesSurvived: 0,
    invulnerable: 0, shake: 0, banner: null, log: [], floaters: [],
    autoPath: [], paused: false, finished: false, failed: false, started: false,
    lastCell: cellKey(start.x, start.y), chartedAwarded: 0,
  };
}

export function playerCell(state) {
  return { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
}

export function chartedPct(state) {
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}

export function revealAround(state, cx, cy, radius) {
  let fresh = 0;
  for (let y = Math.max(0, cy - radius); y <= Math.min(state.maze.rows - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(state.maze.cols - 1, cx + radius); x++) {
      if (Math.hypot(x - cx, y - cy) > radius + 0.4) continue;
      const k = cellKey(x, y);
      if (!state.explored.has(k)) { state.explored.add(k); fresh++; }
    }
  }
  return fresh;
}

export function isFlooded(state, x, y) {
  return state.surging && y >= state.maze.rows - state.depth.floodRows;
}

export function pushLog(state, text, tone = 'dim') {
  state.log.unshift({ text, tone, at: state.time });
  state.log = state.log.slice(0, 5);
}

export function pushBanner(state, title, detail, tone = 'gold', seconds = 3.2) {
  state.banner = { title, detail, tone, until: state.time + seconds };
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, born: state.time });
  if (state.floaters.length > 14) state.floaters.shift();
}

// Wardens patrol between far waypoints; inside scent range they hunt along real
// corridors (breadth-first), so a loop or a chalked junction is a genuine escape.
export function updateWardens(state, dt) {
  const pc = playerCell(state);
  const blocked = lockedGateCells(state);
  for (const warden of state.wardens) {
    const wc = { x: Math.floor(warden.x), y: Math.floor(warden.y) };
    const scent = findPath(state.maze, wc.x, wc.y, pc.x, pc.y, blocked);
    warden.distance = scent ? scent.length - 1 : 99;
    warden.repath -= dt;
    if (warden.distance <= 6) {
      warden.mode = 'HUNTING';
      if (warden.repath <= 0) { warden.path = scent.slice(1); warden.repath = 0.45; }
    } else {
      warden.mode = 'PATROL';
      if (!warden.path.length && warden.repath <= 0) {
        const dist = distancesFrom(state.maze, wc.x, wc.y, blocked);
        const far = [...dist.entries()].filter(([, d]) => d >= 8 && d <= 16);
        if (far.length) {
          const [key] = far[Math.floor(Math.abs(Math.sin(state.time * 12.9898 + warden.home.x * 78.233)) * far.length) % far.length];
          const [tx, ty] = key.split(',').map(Number);
          warden.waypoint = { x: tx, y: ty };
          const route = findPath(state.maze, wc.x, wc.y, tx, ty, blocked);
          warden.path = route ? route.slice(1) : [];
        }
        warden.repath = 0.8;
      }
    }
    const speed = warden.speed * (warden.mode === 'HUNTING' ? 1.28 : 1) * (state.surging ? 0.82 : 1);
    let budget = speed * dt;
    while (budget > 0 && warden.path.length) {
      const target = warden.path[0];
      const tx = target.x + 0.5, ty = target.y + 0.5;
      const dx = tx - warden.x, dy = ty - warden.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.02) { warden.path.shift(); continue; }
      const step = Math.min(budget, len);
      warden.x += (dx / len) * step;
      warden.y += (dy / len) * step;
      budget -= step;
      if (step >= len - 0.001) warden.path.shift();
    }
  }
}

// The named threat: a countdown the player can plan around, then a surge that
// drowns the low rows, halves wading speed and snuffs lantern oil faster.
export function updateTide(state, dt, onSurgeStart, onSurgeEnd) {
  if (state.surging) {
    state.surgeLeft -= dt;
    if (state.surgeLeft <= 0) {
      state.surging = false;
      state.tideClock = state.depth.tideCycle;
      state.surgesSurvived++;
      onSurgeEnd();
    }
  } else {
    state.tideClock -= dt;
    if (state.tideClock <= 0) {
      state.surging = true;
      state.surgeLeft = 7;
      onSurgeStart();
    }
  }
}
