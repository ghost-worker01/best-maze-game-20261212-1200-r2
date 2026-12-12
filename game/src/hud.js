// hud.js — the instrument panels around the chart: score and clock in the header,
// the map that fills as you walk, keys against gates, wardens by distance, tools,
// the run ledger, the event log and the honest system census in the footer.

import { DEPTHS, MAP_BOX, PALETTE, TOOLS, formatClock, formatTime } from './config.js';
import { cellKey, findPath, wallCount } from './maze.js';
import { chartedPct, isFlooded, lockedGateCells, playerCell } from './world.js';
import { bigNumber, drawHeart, drawKeyIcon, drawPearl, drawRelic, label, meter, panel, pill } from './art.js';
import { accessiblePalette, pulseRate, transformColour } from './access.js';

export const TOOL_ZONES = TOOLS.map((tool, i) => ({ id: tool.id, x: 818 + i * 104, y: 580, w: 96, h: 44 }));

function distanceTo(state, tx, ty) {
  const pc = playerCell(state);
  const blocked = lockedGateCells(state);
  blocked.delete(cellKey(tx, ty));
  const path = findPath(state.maze, pc.x, pc.y, tx, ty, blocked);
  return path ? path.length - 1 : null;
}

export function drawHeader(ctx, state, game) {
  label(ctx, 'THE BRINEGATE CARTOGRAPHER', 24, 30, 27, PALETTE.parchment, 'left', 700);
  label(ctx, 'Chart the drowned maze · 3 keys open 3 gates · reach the EXIT before the tide takes the low rows',
    24, 56, 13.5, PALETTE.dim);
  pill(ctx, 24, 68, 300, 24,
    'DEPTH ' + (state.depthIndex + 1) + ' / 8 — ' + state.depth.name.toUpperCase(), '#123f57', '#cfe8ef', 12);
  const tideText = state.surging
    ? '🌊 THE BRINE TIDE IS SURGING — ' + state.surgeLeft.toFixed(1) + 's · low ' + state.depth.floodRows + ' rows drowned'
    : '🌊 THE BRINE TIDE surges in ' + formatClock(state.tideClock) + ' — finish high, wade slow';
  pill(ctx, 336, 68, 450, 24, tideText, state.surging ? '#a4132c' : '#0b5d8a', '#ffffff', 12.5);

  label(ctx, 'SCORE', 818, 22, 11, PALETTE.faint, 'left', 700);
  bigNumber(ctx, state.score.toLocaleString('en-US'), 818, 48, 32, PALETTE.gold);
  label(ctx, 'TIME ' + formatTime(state.time), 985, 30, 19, PALETTE.ink, 'left', 700);
  label(ctx, 'par ' + formatClock(state.depth.par) + ' · ' + state.steps + ' steps counted', 985, 54, 12.5, PALETTE.dim);
  for (let i = 0; i < 3; i++) drawHeart(ctx, 1196 + i * 30, 34, 22, i < state.hearts);
  label(ctx, 'LANTERN OIL', 818, 74, 10.5, PALETTE.faint, 'left', 700);
  meter(ctx, 896, 68, 150, 11, state.oil / 100, state.oil > 25 ? '#ffb84c' : PALETTE.danger);
  label(ctx, Math.round(state.oil) + '%', 1054, 74, 12, PALETTE.ink, 'left', 700);
  label(ctx, 'SPRINT', 1102, 74, 10.5, PALETTE.faint, 'left', 700);
  meter(ctx, 1152, 68, 104, 11, state.stamina / 100, PALETTE.jade);
  if (game.muted) label(ctx, 'MUTED (M)', 1256, 22, 11, PALETTE.coral, 'right', 700);
}

export function drawMinimap(ctx, state, game) {
  const accessPrefs = game ? game.access : null;
  const palette = accessiblePalette(PALETTE, accessPrefs);
  panel(ctx, 802, 104, 454, 248, 'MAP — FILLS AS YOU WALK', PALETTE.tide);
  const pct = chartedPct(state);
  bigNumber(ctx, pct + '%', 1240, 122, 26, PALETTE.tide, 'right');
  label(ctx, 'charted · ' + state.explored.size + ' / ' + (state.maze.cols * state.maze.rows) + ' cells',
    1240, 146, 11.5, PALETTE.dim, 'right');
  const cw = MAP_BOX.w / state.maze.cols;
  const ch = MAP_BOX.h / state.maze.rows;
  const ox = MAP_BOX.x;
  const oy = MAP_BOX.y + 22;
  ctx.save();
  ctx.fillStyle = '#051a26';
  ctx.fillRect(ox - 4, oy - 4, MAP_BOX.w + 8, MAP_BOX.h + 8);
  for (const c of state.maze.cells) {
    const seen = state.explored.has(cellKey(c.x, c.y));
    const px = ox + c.x * cw;
    const py = oy + c.y * ch;
    ctx.fillStyle = seen
      ? (isFlooded(state, c.x, c.y) ? '#1d6f9e' : (state.visited.has(cellKey(c.x, c.y)) ? '#2b7f8c' : '#175263'))
      : '#0a2434';
    ctx.fillRect(px, py, cw, ch);
    if (seen) {
      ctx.strokeStyle = '#d9b878';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cw, py); }
      if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + ch); }
      if (c.x === state.maze.cols - 1 && c.walls.e) { ctx.moveTo(px + cw, py); ctx.lineTo(px + cw, py + ch); }
      if (c.y === state.maze.rows - 1 && c.walls.s) { ctx.moveTo(px, py + ch); ctx.lineTo(px + cw, py + ch); }
      ctx.stroke();
    }
  }
  for (const key of state.keys) {
    if (key.held || !state.explored.has(cellKey(key.x, key.y))) continue;
    ctx.fillStyle = transformColour(key.color, accessPrefs ? accessPrefs.colourMode : 'original');
    ctx.beginPath(); ctx.arc(ox + (key.x + 0.5) * cw, oy + (key.y + 0.5) * ch, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const gate of state.gates) {
    if (!state.explored.has(cellKey(gate.x, gate.y))) continue;
    ctx.fillStyle = gate.open ? 'rgba(255,255,255,0.25)'
      : transformColour(gate.color, accessPrefs ? accessPrefs.colourMode : 'original');
    ctx.fillRect(ox + gate.x * cw + 1, oy + gate.y * ch + 1, cw - 2, ch - 2);
  }
  for (const warden of state.wardens) {
    const wc = { x: Math.floor(warden.x), y: Math.floor(warden.y) };
    if (!state.explored.has(cellKey(wc.x, wc.y))) continue;
    ctx.fillStyle = warden.mode === 'HUNTING' ? palette.danger : '#9a86c8';
    ctx.beginPath(); ctx.arc(ox + warden.x * cw, oy + warden.y * ch, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = palette.jade;
  ctx.fillRect(ox + state.exit.x * cw, oy + state.exit.y * ch, cw, ch);
  label(ctx, 'EXIT →', ox + state.exit.x * cw - 6, oy + (state.exit.y + 1.6) * ch, 11, palette.jade, 'right', 700);
  const pulse = 0.5 + 0.5 * Math.sin(state.time * pulseRate(accessPrefs));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + state.player.x * cw, oy + state.player.y * ch, 4.6 + pulse, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.restore();
  label(ctx, '■ you   ■ EXIT   ● keys   ■ gates   ● wardens   ▦ flooded rows', 820, 340, 11.5, PALETTE.faint);
}

export function drawKeysAndWardens(ctx, state) {
  panel(ctx, 802, 360, 454, 148, 'KEYS → GATES · WARDENS BY DISTANCE', PALETTE.coral);
  state.keys.forEach((key, i) => {
    const y = 410 + i * 29;
    const gate = state.gates[i];
    drawKeyIcon(ctx, 838, y, 26, key.color, key.held || gate.open);
    label(ctx, key.name, 862, y - 8, 13, key.held || gate.open ? PALETTE.ink : PALETTE.dim, 'left', 700);
    const keyDist = key.held || gate.open ? null : distanceTo(state, key.x, key.y);
    label(ctx, gate.open ? 'gate open ✓' : key.held ? 'in your hand — go to the gate' :
      keyDist === null ? 'beyond a locked gate' : keyDist + ' cells away',
      862, y + 9, 11.5, PALETTE.faint);
    pill(ctx, 1012, y - 12, 104, 24, gate.gate, gate.open ? '#123f57' : gate.dark, '#ffffff', 11);
    const gateDist = gate.open ? null : distanceTo(state, gate.x, gate.y);
    label(ctx, gate.open ? 'OPEN ✓' : gateDist === null ? 'sealed' : gateDist + ' cells', 1238, y, 12.5,
      gate.open ? PALETTE.jade : gate.color, 'right', 700);
  });
  const nearest = state.wardens.slice().sort((a, b) => a.distance - b.distance);
  nearest.forEach((warden, i) => {
    if (i >= 3) return;
    const x = 818 + i * 148;
    const hunting = warden.mode === 'HUNTING';
    label(ctx, (hunting ? '⚠ ' : '') + warden.name, x, 486, 12, hunting ? PALETTE.danger : '#c9bdf0', 'left', 700);
    label(ctx, warden.mode + ' · ' + warden.distance + ' cells', x, 502, 11, PALETTE.faint);
  });
  if (state.wardens.length > 3) {
    label(ctx, '+' + (state.wardens.length - 3) + ' more wardens patrol', 1240, 486, 11, PALETTE.faint, 'right');
  }
}

export function drawToolsAndLedger(ctx, state) {
  panel(ctx, 802, 516, 454, 128, 'TOOLS · RUN LEDGER · EVENT LOG', PALETTE.jade);
  TOOL_ZONES.forEach((zone, i) => {
    const tool = TOOLS[i];
    const count = state.inventory[tool.id];
    ctx.save();
    ctx.fillStyle = count > 0 ? '#0d3a4d' : 'rgba(255,255,255,0.04)';
    ctx.strokeStyle = count > 0 ? PALETTE.panelEdge : 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(zone.x, zone.y - 34, zone.w, zone.h, 8); ctx.fill(); ctx.stroke();
    ctx.restore();
    label(ctx, tool.key + ' ' + tool.name, zone.x + 9, zone.y - 20, 12, PALETTE.ink, 'left', 700);
    bigNumber(ctx, '×' + count, zone.x + zone.w - 8, zone.y - 19, 16, count > 0 ? PALETTE.gold : PALETTE.faint, 'right');
    label(ctx, tool.hint, zone.x + 10, zone.y + 2, 10, PALETTE.faint);
  });
  label(ctx, 'COMBO', 1140, 554, 10.5, PALETTE.faint, 'left', 700);
  bigNumber(ctx, '×' + state.combo, 1196, 556, 26, state.combo > 1 ? PALETTE.coral : PALETTE.dim);
  meter(ctx, 1140, 572, 100, 7, state.comboTimer / 4, PALETTE.coral);
  label(ctx, 'best ×' + state.bestCombo, 1140, 588, 11, PALETTE.faint);
  drawPearl(ctx, 830, 606, 7);
  label(ctx, 'pearls ' + state.pearlsTaken + ' / ' + state.pearls.length, 846, 606, 12.5, PALETTE.ink, 'left', 700);
  drawRelic(ctx, 962, 606, 20, false);
  label(ctx, 'relics ' + state.relicsTaken + ' / 3', 980, 606, 12.5, PALETTE.ink, 'left', 700);
  label(ctx, 'surges survived ' + state.surgesSurvived + ' · hits ' + state.hits, 1092, 606, 12, PALETTE.dim);
  state.log.slice(0, 1).forEach((entry) => {
    const color = { gold: PALETTE.gold, danger: PALETTE.danger, jade: PALETTE.jade, tide: '#7fd4ff', dim: PALETTE.dim }[entry.tone] || PALETTE.dim;
    label(ctx, '› ' + entry.text, 818, 630, 12, color);
  });
}

export function drawFooter(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,32,46,0.92)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath(); ctx.roundRect(16, 654, 1248, 54, 10); ctx.fill(); ctx.stroke();
  ctx.restore();
  const census = state.maze.cols + '×' + state.maze.rows + ' chart · ' + wallCount(state.maze) + ' wall faces · ' +
    state.solution.length + ' solution cells · ' + state.maze.loopsKnocked + ' loop passages · 3 keys · 3 gates · ' +
    state.wardens.length + ' wardens · ' + state.pearls.length + ' pearls · 3 relics · ' + state.currents.length +
    ' sluice currents · tide every ' + state.depth.tideCycle + 's · 8 depths · par ' + formatClock(state.depth.par);
  label(ctx, 'SYSTEM CENSUS — ' + census, 640, 671, 12.5, PALETTE.parchment, 'center', 700);
  label(ctx, 'WASD / arrows walk · mouse click pathfinds · SHIFT sprint · 1 flare · 2 chalk · 3 rope recall · SPACE anchor · P pause · R restart depth · M mute',
    640, 693, 12, PALETTE.dim, 'center');
}

export function drawOverlay(ctx, state, game) {
  if (game.screen === 'play' && !state.paused) return;
  ctx.save();
  ctx.fillStyle = 'rgba(3,14,22,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const bx = 300, by = 108, bw = 680, bh = 504;
  ctx.fillStyle = 'rgba(8,38,54,0.97)';
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 16); ctx.fill(); ctx.stroke();
  ctx.restore();

  if (game.screen === 'title') {
    label(ctx, 'THE BRINEGATE', 640, 168, 46, PALETTE.parchment, 'center', 700);
    label(ctx, 'C A R T O G R A P H E R', 640, 208, 24, PALETTE.tide, 'center', 700);
    label(ctx, 'Eight salt-catacomb mazes are drowning one tide at a time. You are the only', 640, 248, 15, PALETTE.ink, 'center');
    label(ctx, 'cartographer who can chart them before the water takes the low rows.', 640, 272, 15, PALETTE.ink, 'center');
    const rules = [
      '🗝  Find the BRASS, CORAL and JADE keys — each opens its gate on the true route.',
      '🗺  Your map fills as you walk. The EXIT is marked; getting there is the puzzle.',
      '👁  Wardens patrol and hunt by corridor. A touch costs a heart and 250 points.',
      '🌊  THE BRINE TIDE surges on a countdown and drowns the low rows — wade slow, plan high.',
      '🕯  Lantern oil drains; flasks refill it. Flares reveal, chalk marks, rope recalls.',
    ];
    rules.forEach((rule, i) => label(ctx, rule, 372, 316 + i * 30, 14.5, PALETTE.dim));
    DEPTHS.forEach((depth, i) => {
      const x = 372 + (i % 4) * 140;
      const y = 486 + Math.floor(i / 4) * 34;
      pill(ctx, x, y, 132, 26, (i + 1) + ' · ' + depth.cols + '×' + depth.rows + ' · ' + depth.wardens + '👁',
        i === 0 ? '#8a6420' : '#123f57', '#ffffff', 11.5);
    });
    label(ctx, 'Press ENTER or click to begin Depth 1 — every run is timed and counted', 640, 580, 16, PALETTE.gold, 'center', 700);
    return;
  }

  if (state.paused && game.screen === 'play') {
    label(ctx, 'PAUSED', 640, 300, 44, PALETTE.parchment, 'center', 700);
    label(ctx, 'The tide waits for no one — except now. Press P to resume.', 640, 348, 16, PALETTE.dim, 'center');
    label(ctx, 'Depth ' + (state.depthIndex + 1) + ' · ' + formatTime(state.time) + ' · ' + state.steps +
      ' steps · ' + chartedPct(state) + '% charted · score ' + state.score.toLocaleString('en-US'), 640, 392, 15, PALETTE.ink, 'center');
    return;
  }

  const result = game.lastResult;
  if (!result) return;
  if (game.screen === 'fail') {
    label(ctx, 'THE CHART IS LOST', 640, 190, 40, PALETTE.danger, 'center', 700);
    label(ctx, result.reason, 640, 232, 16, PALETTE.ink, 'center');
    label(ctx, 'Depth ' + (state.depthIndex + 1) + ' — ' + state.depth.name + ' · survived ' + formatTime(state.time) +
      ' · ' + state.steps + ' steps · ' + chartedPct(state) + '% charted', 640, 272, 15, PALETTE.dim, 'center');
    label(ctx, 'Score kept: ' + state.score.toLocaleString('en-US') + ' · pearls ' + state.pearlsTaken +
      ' · relics ' + state.relicsTaken + ' / 3 · best combo ×' + state.bestCombo, 640, 304, 15, PALETTE.ink, 'center');
    label(ctx, 'Press ENTER to redraw this depth — the maze is the same, you are wiser', 640, 372, 17, PALETTE.gold, 'center', 700);
    return;
  }

  label(ctx, game.screen === 'campaign' ? 'BRINEGATE CHARTED!' : 'DEPTH ' + (state.depthIndex + 1) + ' CHARTED!',
    640, 164, 38, PALETTE.parchment, 'center', 700);
  label(ctx, state.depth.name + ' — the way out is inked before the tide could take it', 640, 198, 15, PALETTE.dim, 'center');
  bigNumber(ctx, result.grade, 430, 268, 92, result.grade === 'S' ? PALETTE.gold : PALETTE.jade, 'center');
  label(ctx, 'GRADE', 430, 322, 12, PALETTE.faint, 'center', 700);
  const rows = [
    ['Time', formatTime(state.time) + '  (par ' + formatClock(state.depth.par) + ')'],
    ['Steps counted', String(state.steps) + '  ·  solution ' + state.solution.length + ' cells'],
    ['Chart filled', chartedPct(state) + '% of ' + (state.maze.cols * state.maze.rows) + ' cells'],
    ['Pearls · relics', state.pearlsTaken + ' / ' + state.pearls.length + '  ·  ' + state.relicsTaken + ' / 3'],
    ['Hearts · hits · combo', state.hearts + ' kept · ' + state.hits + ' hits · best ×' + state.bestCombo],
    ['Depth score', '+' + result.depthScore.toLocaleString('en-US')],
    ['Campaign score', result.campaignScore.toLocaleString('en-US')],
  ];
  rows.forEach((row, i) => {
    label(ctx, row[0], 540, 232 + i * 30, 14, PALETTE.faint);
    label(ctx, row[1], 900, 232 + i * 30, 15, PALETTE.ink, 'right', 700);
  });
  DEPTHS.forEach((depth, i) => {
    const x = 372 + (i % 4) * 140;
    const y = 462 + Math.floor(i / 4) * 36;
    const done = game.campaign[i];
    pill(ctx, x, y, 132, 28,
      (i + 1) + ' ' + (done ? done.grade + ' · ' + formatClock(done.time) : i === state.depthIndex + 1 ? 'NEXT →' : '· · ·'),
      done ? '#0d6b42' : i === state.depthIndex + 1 ? '#8a6420' : '#123f57', '#ffffff', 12);
  });
  label(ctx, game.screen === 'campaign'
    ? 'All eight depths charted. Press ENTER to sail the whole campaign again'
    : 'Press ENTER for Depth ' + (state.depthIndex + 2) + ' — ' + DEPTHS[state.depthIndex + 1].name +
      ' (' + DEPTHS[state.depthIndex + 1].cols + '×' + DEPTHS[state.depthIndex + 1].rows + ', ' +
      DEPTHS[state.depthIndex + 1].wardens + ' wardens, tide ' + DEPTHS[state.depthIndex + 1].tideCycle + 's)',
    640, 576, 15.5, PALETTE.gold, 'center', 700);
}
