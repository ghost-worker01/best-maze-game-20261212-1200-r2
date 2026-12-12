// shots.js — deterministic screenshot states (?shot=cover|play|threat|end&seed=N).
// Each preset walks the real solution, charts the real map and sets the real clocks,
// so every screenshot is the game's own code rendering a moment a player can reach.

import { cellKey } from './maze.js';
import { chartedPct, pushBanner, pushLog, revealAround } from './world.js';

function walkSolution(state, share, revealRadius = 3) {
  const upto = Math.max(1, Math.floor(state.solution.length * share));
  const walked = state.solution.slice(0, upto);
  state.trail = walked.slice();
  for (const step of walked) {
    state.visited.add(cellKey(step.x, step.y));
    revealAround(state, step.x, step.y, revealRadius);
  }
  const here = walked[walked.length - 1];
  state.player.x = here.x + 0.5;
  state.player.y = here.y + 0.5;
  state.player.face = 1;
  state.lastCell = cellKey(here.x, here.y);
  state.steps = Math.round(upto * 2.9);
  // Pearls on the walked route and in charted detours are honestly collected.
  let collected = 0;
  for (const pearl of state.pearls) {
    const onRoute = state.visited.has(cellKey(pearl.x, pearl.y));
    const detour = state.explored.has(cellKey(pearl.x, pearl.y)) && ((pearl.x * 7 + pearl.y * 13) % 5 < 2);
    if (onRoute || detour) { pearl.taken = true; collected++; }
  }
  state.pearlsTaken = collected;
  return here;
}

function placeWardenNear(state, index, offsetCells, mode) {
  const warden = state.wardens[index];
  if (!warden) return;
  const at = state.solution[Math.min(state.solution.length - 1,
    Math.max(0, state.trail.length + offsetCells))];
  warden.x = at.x + 0.5;
  warden.y = at.y + 0.5;
  warden.mode = mode;
  warden.distance = Math.abs(offsetCells);
  warden.path = [];
  revealAround(state, at.x, at.y, 2);
}

function grantKeys(state, count) {
  state.keys.forEach((key, i) => {
    if (i < count) {
      key.held = true;
      revealAround(state, key.x, key.y, 2);
      state.visited.add(cellKey(key.x, key.y));
    }
  });
  state.gates.forEach((gate, i) => {
    if (i < count - 0 && i < count) { /* opened below by caller intent */ }
    if (i < count - 1 || (count === 3 && i < 2)) {
      gate.open = true;
      revealAround(state, gate.x, gate.y, 2);
    }
  });
  state.keysHeld = count;
  state.gatesOpened = state.gates.filter((g) => g.open).length;
}

export function applyShot(game, shot) {
  const state = game.state;
  game.screen = 'play';
  state.started = true;

  if (shot === 'play') {
    walkSolution(state, 0.24);
    grantKeys(state, 1);
    state.time = 41.6;
    state.score = 2840;
    state.combo = 3; state.bestCombo = 4; state.comboTimer = 2.6;
    state.oil = 78; state.stamina = 88;
    state.tideClock = 31;
    placeWardenNear(state, 0, 9, 'PATROL');
    if (state.wardens[1]) placeWardenNear(state, 1, -14, 'PATROL');
    pushLog(state, 'BRASS KEY found in a dead end — the gate is on the true route', 'gold');
    pushLog(state, 'Map ' + chartedPct(state) + '% charted · EXIT marked north-east', 'dim');
    pushBanner(state, '🗝 BRASS KEY IN HAND', 'Follow the chart to the BRASS GATE — coral and jade still hide', 'gold', 999);
  }

  if (shot === 'cover') {
    walkSolution(state, 0.5);
    grantKeys(state, 2);
    state.relics[0].taken = true; state.relicsTaken = 1;
    revealAround(state, state.relics[0].x, state.relics[0].y, 2);
    state.time = 107.3;
    state.score = 12480;
    state.combo = 6; state.bestCombo = 6; state.comboTimer = 3.1;
    state.oil = 64; state.stamina = 72;
    state.tideClock = 7;
    state.chalk = [state.solution[8], state.solution[20]].map((c) => ({ x: c.x, y: c.y }));
    state.anchor = { ...state.solution[Math.floor(state.solution.length * 0.4)] };
    placeWardenNear(state, 0, 5, 'HUNTING');
    if (state.wardens[1]) placeWardenNear(state, 1, -11, 'PATROL');
    pushLog(state, 'CORAL GATE opened · JADE KEY still hiding in the dark', 'jade');
    pushLog(state, 'Tide Astrolabe recovered (+750) · combo ×6 burning', 'gold');
    pushBanner(state, '🌊 THE BRINE TIDE SURGES IN 0:07',
      'Low rows drown first — the JADE GATE route stays high and dry', 'tide', 999);
  }

  if (shot === 'threat') {
    walkSolution(state, 0.74);
    grantKeys(state, 3);
    state.relics[0].taken = true; state.relics[1].taken = true; state.relicsTaken = 2;
    state.time = 151.8;
    state.score = 18960;
    state.hearts = 2; state.hits = 1;
    state.combo = 8; state.bestCombo = 8; state.comboTimer = 3.6;
    state.oil = 38; state.stamina = 44;
    state.surging = true; state.surgeLeft = 4.6; state.surgesSurvived = 2;
    state.inventory = { flare: 1, chalk: 4, rope: 1 };
    placeWardenNear(state, 0, 3, 'HUNTING');
    if (state.wardens[1]) placeWardenNear(state, 1, 8, 'HUNTING');
    if (state.wardens[2]) placeWardenNear(state, 2, -9, 'PATROL');
    pushLog(state, '⚠ VESS is hunting — break line of corridor through a loop', 'danger');
    pushLog(state, 'Surge drowned the low rows · oil burning faster', 'tide');
    pushBanner(state, '⚠ SURGE + HUNT — JADE GATE AHEAD',
      'All 3 keys held · wade slow below, sprint the high corridor to the EXIT', 'danger', 999);
  }

  if (shot === 'end') {
    walkSolution(state, 0.97);
    grantKeys(state, 3);
    state.gates.forEach((gate) => { gate.open = true; });
    state.gatesOpened = 3;
    state.relics.forEach((relic) => { relic.taken = true; });
    state.relicsTaken = 3;
    state.time = 92.4;
    state.score = 24110;
    state.combo = 5; state.bestCombo = 8; state.comboTimer = 2.2;
    state.oil = 57; state.surgesSurvived = 2;
    placeWardenNear(state, 0, -16, 'PATROL');
    pushLog(state, 'EXIT reached with all 3 relics · no heart lost', 'jade');
    game.campaign = game.campaign.map((entry, i) =>
      i < state.depthIndex ? { grade: ['A', 'S'][i] || 'A', time: [88, 101][i] || 120, score: 9000 } : entry);
    game.finishDepth(true);
  }
  state.floaters = [];
  return state;
}
