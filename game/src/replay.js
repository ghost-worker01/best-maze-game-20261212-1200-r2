// replay.js — the route recorder: every cell the cartographer enters is kept in
// a bounded ring, so a finished depth can be audited, compared with its par and
// its true solution, exported as one compact string, or drawn back over the
// chart as a ghost trail. The ghost stays hidden until summoned with G.

export const GHOST_TOGGLE_KEY = 'KeyG';
export const REPLAY_CAPACITY = 4096;

const DIRECTION_GLYPHS = { '0,-1': 'N', '1,0': 'E', '0,1': 'S', '-1,0': 'W' };
const GLYPH_DELTAS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

export function createReplay(depthIndex, startCell, capacity) {
  const limit = typeof capacity === 'number' && capacity > 16 ? Math.floor(capacity) : REPLAY_CAPACITY;
  return {
    depthIndex,
    capacity: limit,
    ghostVisible: false,
    origin: startCell ? { x: startCell.x, y: startCell.y } : { x: 0, y: 0 },
    cells: startCell ? [{ x: startCell.x, y: startCell.y, at: 0 }] : [],
    markers: [],
    dropped: 0,
    teleports: 0,
  };
}

export function replayRecord(replay, cell, atSeconds) {
  const last = replay.cells[replay.cells.length - 1];
  if (last && last.x === cell.x && last.y === cell.y) return false;
  const stamp = typeof atSeconds === 'number' && Number.isFinite(atSeconds)
    ? Math.round(atSeconds * 10) / 10 : 0;
  if (last && Math.abs(cell.x - last.x) + Math.abs(cell.y - last.y) > 1) replay.teleports++;
  replay.cells.push({ x: cell.x, y: cell.y, at: stamp });
  while (replay.cells.length > replay.capacity) {
    replay.cells.shift();
    replay.dropped++;
  }
  return true;
}

export function replayMark(replay, label, cell, atSeconds) {
  const stamp = typeof atSeconds === 'number' && Number.isFinite(atSeconds)
    ? Math.round(atSeconds * 10) / 10 : 0;
  replay.markers.push({ label, x: cell.x, y: cell.y, at: stamp });
  if (replay.markers.length > 96) replay.markers.splice(0, replay.markers.length - 96);
  return replay.markers[replay.markers.length - 1];
}

export function toggleGhostTrail(replay) {
  replay.ghostVisible = !replay.ghostVisible;
  return replay.ghostVisible;
}

export function replaySteps(replay) {
  return Math.max(0, replay.cells.length - 1);
}

export function replayRevisits(replay) {
  const seen = new Set();
  let revisits = 0;
  for (const cell of replay.cells) {
    const key = cell.x + ',' + cell.y;
    if (seen.has(key)) revisits++;
    else seen.add(key);
  }
  return revisits;
}

export function replayDistinctCells(replay) {
  const seen = new Set();
  for (const cell of replay.cells) seen.add(cell.x + ',' + cell.y);
  return seen.size;
}

export function replayBounds(replay) {
  if (!replay.cells.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const cell of replay.cells) {
    if (cell.x < minX) minX = cell.x;
    if (cell.y < minY) minY = cell.y;
    if (cell.x > maxX) maxX = cell.x;
    if (cell.y > maxY) maxY = cell.y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

export function replayDirectionString(replay) {
  let glyphs = '';
  for (let i = 1; i < replay.cells.length; i++) {
    const dx = replay.cells[i].x - replay.cells[i - 1].x;
    const dy = replay.cells[i].y - replay.cells[i - 1].y;
    const glyph = DIRECTION_GLYPHS[dx + ',' + dy];
    glyphs += glyph || '!';
  }
  return glyphs;
}

export function runLengthEncode(glyphs) {
  let encoded = '';
  let index = 0;
  while (index < glyphs.length) {
    const glyph = glyphs[index];
    let run = 1;
    while (index + run < glyphs.length && glyphs[index + run] === glyph) run++;
    encoded += run > 1 ? glyph + run : glyph;
    index += run;
  }
  return encoded;
}

export function runLengthDecode(encoded) {
  let glyphs = '';
  let index = 0;
  while (index < encoded.length) {
    const glyph = encoded[index];
    if (!'NESW!'.includes(glyph)) return null;
    index++;
    let digits = '';
    while (index < encoded.length && encoded[index] >= '0' && encoded[index] <= '9') {
      digits += encoded[index];
      index++;
    }
    const run = digits ? parseInt(digits, 10) : 1;
    if (run < 1 || run > 9999) return null;
    glyphs += glyph.repeat(run);
  }
  return glyphs;
}

export function encodeReplay(replay) {
  const head = 'BG1.' + replay.depthIndex + '.' + replay.origin.x + '.' + replay.origin.y;
  const body = runLengthEncode(replayDirectionString(replay));
  const marks = replay.markers.map((marker) => marker.label).join('-');
  return marks ? head + '.' + body + '.' + marks : head + '.' + body;
}

export function decodeReplay(text) {
  if (typeof text !== 'string') return null;
  const parts = text.trim().split('.');
  if (parts.length < 5 || parts[0] !== 'BG1') return null;
  const depthIndex = parseInt(parts[1], 10);
  const originX = parseInt(parts[2], 10);
  const originY = parseInt(parts[3], 10);
  if (![depthIndex, originX, originY].every(Number.isFinite)) return null;
  const glyphs = runLengthDecode(parts[4] || '');
  if (glyphs === null) return null;
  const cells = [{ x: originX, y: originY }];
  let x = originX;
  let y = originY;
  for (const glyph of glyphs) {
    const delta = GLYPH_DELTAS[glyph];
    if (!delta) return null;
    x += delta[0];
    y += delta[1];
    cells.push({ x, y });
  }
  return {
    depthIndex,
    origin: { x: originX, y: originY },
    cells,
    markers: parts[5] ? parts[5].split('-').filter(Boolean) : [],
  };
}

export function replayEfficiency(replay, solutionCells, parSeconds, elapsedSeconds) {
  const steps = replaySteps(replay);
  const solution = typeof solutionCells === 'number' && solutionCells > 0 ? solutionCells : null;
  const routeShare = solution ? Math.min(1, solution / Math.max(1, steps)) : null;
  const timeShare = parSeconds && elapsedSeconds
    ? Math.min(1, parSeconds / Math.max(0.1, elapsedSeconds)) : null;
  const parts = [routeShare, timeShare].filter((value) => value !== null);
  const blended = parts.length ? parts.reduce((sum, value) => sum + value, 0) / parts.length : 0;
  let verdict = 'still charting';
  if (blended >= 0.9) verdict = 'surveyor-grade route';
  else if (blended >= 0.7) verdict = 'tidy route, few wasted corridors';
  else if (blended >= 0.5) verdict = 'honest detours, keys cost steps';
  else if (steps > 0) verdict = 'a scenic drowning, much ink spent';
  return {
    steps,
    solutionCells: solution,
    detourCells: solution ? Math.max(0, steps - solution) : null,
    routeShare,
    timeShare,
    blended,
    verdict,
  };
}

export function replaySummaryLines(replay, solutionCells, parSeconds, elapsedSeconds) {
  const bounds = replayBounds(replay);
  const efficiency = replayEfficiency(replay, solutionCells, parSeconds, elapsedSeconds);
  const lines = [
    'route cells ' + replay.cells.length + ' · steps ' + efficiency.steps +
      ' · distinct ' + replayDistinctCells(replay) + ' · revisits ' + replayRevisits(replay),
    'rope recalls / teleports ' + replay.teleports + ' · markers ' + replay.markers.length +
      ' · ring drops ' + replay.dropped,
  ];
  if (bounds) {
    lines.push('route spans ' + bounds.width + '×' + bounds.height + ' cells, from ' +
      bounds.minX + ',' + bounds.minY + ' to ' + bounds.maxX + ',' + bounds.maxY);
  }
  if (efficiency.solutionCells) {
    lines.push('true solution ' + efficiency.solutionCells + ' cells · detour ' +
      efficiency.detourCells + ' cells · ' + efficiency.verdict);
  }
  lines.push('export: ' + encodeReplay(replay));
  return lines;
}

export function replayMarkerLabels(replay) {
  return replay.markers.map((marker) => marker.label + '@' + marker.x + ',' + marker.y);
}

function ghostColour(index, total) {
  const share = total > 1 ? index / (total - 1) : 1;
  const alpha = 0.18 + share * 0.62;
  return 'rgba(127,212,255,' + alpha.toFixed(3) + ')';
}

export function drawGhostTrail(ctx, replay, geometry) {
  if (!replay.ghostVisible || replay.cells.length < 2 || !geometry) return;
  const cell = geometry.cell;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < replay.cells.length; i++) {
    const from = replay.cells[i - 1];
    const to = replay.cells[i];
    if (Math.abs(to.x - from.x) + Math.abs(to.y - from.y) > 1) continue;
    ctx.strokeStyle = ghostColour(i, replay.cells.length);
    ctx.lineWidth = Math.max(2, cell * 0.22);
    ctx.beginPath();
    ctx.moveTo(geometry.x + (from.x + 0.5) * cell, geometry.y + (from.y + 0.5) * cell);
    ctx.lineTo(geometry.x + (to.x + 0.5) * cell, geometry.y + (to.y + 0.5) * cell);
    ctx.stroke();
  }
  for (const marker of replay.markers) {
    const mx = geometry.x + (marker.x + 0.5) * cell;
    const my = geometry.y + (marker.y + 0.5) * cell;
    ctx.fillStyle = 'rgba(232,182,76,0.95)';
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(3, cell * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#04141c';
    ctx.font = '700 ' + Math.max(8, Math.round(cell * 0.34)) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(marker.label.slice(0, 1).toUpperCase(), mx, my);
  }
  const head = replay.cells[replay.cells.length - 1];
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(geometry.x + (head.x + 0.5) * cell, geometry.y + (head.y + 0.5) * cell,
    Math.max(4, cell * 0.3), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawReplayStrip(ctx, replay, solutionCells, parSeconds, elapsedSeconds) {
  if (!replay.ghostVisible) return;
  const lines = replaySummaryLines(replay, solutionCells, parSeconds, elapsedSeconds);
  const shown = lines.slice(0, 2);
  ctx.save();
  ctx.fillStyle = 'rgba(6,32,46,0.94)';
  ctx.strokeStyle = '#1d4b61';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(24, 596, 762, 54, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fd4ff';
  ctx.font = '700 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GHOST TRAIL — G hides', 40, 610);
  ctx.fillStyle = '#cfe8ef';
  ctx.font = '400 12px Georgia, serif';
  shown.forEach((line, i) => {
    ctx.fillText(line, 40, 628 + i * 14);
  });
  ctx.restore();
}
