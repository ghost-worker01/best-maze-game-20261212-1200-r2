// render.js — the chart itself: stone corridors that brighten as they are explored,
// the lantern's pool of light, gates, wardens with their distance tags, the tide
// drowning the low rows, and the marked EXIT burning through the dark.

import { MAZE_BOX, PALETTE } from './config.js';
import { cellKey } from './maze.js';
import { cellHash } from './random.js';
import { isFlooded } from './world.js';
import { drawFlask, drawKeyIcon, drawPearl, drawRelic, label, tag } from './art.js';

export function mazeGeometry(state) {
  const cell = Math.floor(Math.min(MAZE_BOX.w / state.maze.cols, MAZE_BOX.h / state.maze.rows));
  const w = cell * state.maze.cols;
  const h = cell * state.maze.rows;
  return { cell, x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2, w, h };
}

export function cellCenter(geo, x, y) {
  return { px: geo.x + (x + 0.5) * geo.cell, py: geo.y + (y + 0.5) * geo.cell };
}

function drawFloors(ctx, state, geo) {
  const { cell } = geo;
  for (const c of state.maze.cells) {
    const px = geo.x + c.x * cell;
    const py = geo.y + c.y * cell;
    const seen = state.explored.has(cellKey(c.x, c.y));
    const walked = state.visited.has(cellKey(c.x, c.y));
    const grain = cellHash(c.x, c.y, state.depthIndex);
    if (seen) {
      const base = walked ? [24, 82, 92] : [16, 62, 78];
      const lift = Math.floor(grain * 14);
      ctx.fillStyle = 'rgb(' + (base[0] + lift) + ',' + (base[1] + lift) + ',' + (base[2] + lift) + ')';
    } else {
      ctx.fillStyle = grain > 0.5 ? '#0e3043' : '#0c2a3a';
    }
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    if (seen && grain > 0.72) {
      ctx.fillStyle = 'rgba(242,223,174,0.16)';
      ctx.beginPath();
      ctx.arc(px + cell * (0.25 + grain * 0.5), py + cell * (0.3 + grain * 0.4), Math.max(1.2, cell * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
    if (isFlooded(state, c.x, c.y)) {
      const wave = 0.5 + 0.5 * Math.sin(state.time * 3.2 + c.x * 0.9 + c.y * 1.7);
      ctx.fillStyle = 'rgba(46,159,216,' + (0.34 + wave * 0.16) + ')';
      ctx.fillRect(px, py + cell * (0.18 + wave * 0.1), cell + 0.5, cell * 0.82);
      ctx.strokeStyle = 'rgba(190,235,255,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px + 2, py + cell * (0.3 + wave * 0.12));
      ctx.quadraticCurveTo(px + cell / 2, py + cell * (0.16 + wave * 0.12), px + cell - 2, py + cell * (0.3 + wave * 0.12));
      ctx.stroke();
    }
  }
}

function drawTrailAndCurrents(ctx, state, geo) {
  const { cell } = geo;
  ctx.save();
  for (const current of state.currents) {
    if (!state.explored.has(cellKey(current.x, current.y))) continue;
    const { px, py } = cellCenter(geo, current.x, current.y);
    const a = Math.atan2(current.dy, current.dx);
    ctx.strokeStyle = 'rgba(120,220,255,0.8)';
    ctx.fillStyle = 'rgba(120,220,255,0.8)';
    ctx.lineWidth = 2;
    for (const off of [-0.16, 0.14]) {
      const ox = px - current.dy * cell * off;
      const oy = py + current.dx * cell * off;
      ctx.beginPath();
      ctx.moveTo(ox - current.dx * cell * 0.26, oy - current.dy * cell * 0.26);
      ctx.lineTo(ox + current.dx * cell * 0.26, oy + current.dy * cell * 0.26);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * cell * 0.34, oy + Math.sin(a) * cell * 0.34);
      ctx.lineTo(ox + Math.cos(a + 2.6) * cell * 0.16, oy + Math.sin(a + 2.6) * cell * 0.16);
      ctx.lineTo(ox + Math.cos(a - 2.6) * cell * 0.16, oy + Math.sin(a - 2.6) * cell * 0.16);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(242,223,174,0.75)';
  const trail = state.trail.slice(-90);
  trail.forEach((step, i) => {
    const { px, py } = cellCenter(geo, step.x, step.y);
    ctx.globalAlpha = 0.14 + 0.6 * (i / Math.max(1, trail.length));
    ctx.beginPath(); ctx.arc(px, py, Math.max(1.6, cell * 0.07), 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

function drawPickups(ctx, state, geo) {
  const { cell } = geo;
  const bob = Math.sin(state.time * 2.6) * cell * 0.05;
  for (const pearl of state.pearls) {
    if (pearl.taken || !state.explored.has(cellKey(pearl.x, pearl.y))) continue;
    const { px, py } = cellCenter(geo, pearl.x, pearl.y);
    drawPearl(ctx, px, py + bob * cellHash(pearl.x, pearl.y), Math.max(3, cell * 0.13));
  }
  for (const oil of state.oils) {
    if (oil.taken || !state.explored.has(cellKey(oil.x, oil.y))) continue;
    const { px, py } = cellCenter(geo, oil.x, oil.y);
    drawFlask(ctx, px, py, cell * 0.62);
  }
  for (const flare of state.flares) {
    if (flare.taken || !state.explored.has(cellKey(flare.x, flare.y))) continue;
    const { px, py } = cellCenter(geo, flare.x, flare.y);
    ctx.save();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px - cell * 0.16, py + cell * 0.24); ctx.lineTo(px + cell * 0.1, py - cell * 0.1); ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(px + cell * 0.16, py - cell * 0.18, cell * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const relic of state.relics) {
    if (relic.taken || !state.explored.has(cellKey(relic.x, relic.y))) continue;
    const { px, py } = cellCenter(geo, relic.x, relic.y);
    drawRelic(ctx, px, py + bob, cell * 0.8, false);
  }
  for (const mark of state.chalk) {
    const { px, py } = cellCenter(geo, mark.x, mark.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    const r = cell * 0.24;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
    ctx.restore();
  }
  const anchor = cellCenter(geo, state.anchor.x, state.anchor.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(232,182,76,0.95)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(anchor.px, anchor.py, cell * 0.3, 0, Math.PI * 2); ctx.stroke();
  label(ctx, '⚓', anchor.px, anchor.py + 1, Math.max(11, cell * 0.42), PALETTE.gold, 'center', 700);
  ctx.restore();
}

function drawKeysGatesExit(ctx, state, geo) {
  const { cell } = geo;
  for (const key of state.keys) {
    if (key.held) continue;
    const seen = state.explored.has(cellKey(key.x, key.y));
    const { px, py } = cellCenter(geo, key.x, key.y);
    if (seen) {
      const glow = ctx.createRadialGradient(px, py, 0, px, py, cell * 1.15);
      glow.addColorStop(0, key.color + '55');
      glow.addColorStop(1, key.color + '00');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(px, py, cell * 1.15, 0, Math.PI * 2); ctx.fill();
      drawKeyIcon(ctx, px, py - cell * 0.08 + Math.sin(state.time * 3) * 2, cell * 0.72, key.color, true);
      tag(ctx, px, py + cell * 0.42, key.name, key.dark);
    } else {
      label(ctx, '?', px, py, Math.max(12, cell * 0.5), key.color, 'center', 700);
    }
  }
  for (const gate of state.gates) {
    const { px, py } = cellCenter(geo, gate.x, gate.y);
    const seen = state.explored.has(cellKey(gate.x, gate.y));
    ctx.save();
    ctx.globalAlpha = seen ? 1 : 0.55;
    if (gate.open) {
      ctx.strokeStyle = gate.color; ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(px - cell * 0.42, py - cell * 0.42, cell * 0.84, cell * 0.84);
      ctx.setLineDash([]);
      label(ctx, 'OPEN', px, py, Math.max(10, cell * 0.34), gate.color, 'center', 700);
    } else {
      ctx.fillStyle = 'rgba(10,20,28,0.72)';
      ctx.fillRect(px - cell * 0.46, py - cell * 0.46, cell * 0.92, cell * 0.92);
      ctx.strokeStyle = gate.color; ctx.lineWidth = Math.max(2.4, cell * 0.09);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(px + i * cell * 0.19, py - cell * 0.46);
        ctx.lineTo(px + i * cell * 0.19, py + cell * 0.46);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(px - cell * 0.46, py - cell * 0.2); ctx.lineTo(px + cell * 0.46, py - cell * 0.2);
      ctx.moveTo(px - cell * 0.46, py + cell * 0.2); ctx.lineTo(px + cell * 0.46, py + cell * 0.2);
      ctx.stroke();
      drawKeyIcon(ctx, px, py, cell * 0.5, '#ffffff', true);
      tag(ctx, px, py - cell * 0.62, gate.gate + ' 🔒', gate.dark);
    }
    ctx.restore();
  }
  const exit = cellCenter(geo, state.exit.x, state.exit.y);
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 3.4);
  const beacon = ctx.createRadialGradient(exit.px, exit.py, 0, exit.px, exit.py, cell * (1.5 + pulse * 0.5));
  beacon.addColorStop(0, 'rgba(63,214,143,0.55)');
  beacon.addColorStop(1, 'rgba(63,214,143,0)');
  ctx.fillStyle = beacon;
  ctx.beginPath(); ctx.arc(exit.px, exit.py, cell * 2, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.strokeStyle = PALETTE.jade; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(exit.px - cell * 0.36, exit.py + cell * 0.44);
  ctx.lineTo(exit.px - cell * 0.36, exit.py - cell * 0.1);
  ctx.quadraticCurveTo(exit.px, exit.py - cell * 0.62, exit.px + cell * 0.36, exit.py - cell * 0.1);
  ctx.lineTo(exit.px + cell * 0.36, exit.py + cell * 0.44);
  ctx.stroke();
  ctx.fillStyle = 'rgba(63,214,143,0.28)';
  ctx.fillRect(exit.px - cell * 0.3, exit.py - cell * 0.18, cell * 0.6, cell * 0.62);
  label(ctx, '↑', exit.px, exit.py + cell * 0.08, Math.max(16, cell * 0.62), '#d9ffe9', 'center', 700);
  tag(ctx, exit.px - cell * 0.7, exit.py + cell * 0.92, 'EXIT — WAY OUT', '#0d6b42');
  ctx.restore();
  const start = cellCenter(geo, state.start.x, state.start.y);
  label(ctx, 'START →', start.px + cell * 1.7, start.py, 10.5, PALETTE.parchment, 'center', 700);
}

function drawWalls(ctx, state, geo) {
  const { cell } = geo;
  const thick = Math.max(4, cell * 0.2);
  ctx.save();
  ctx.lineCap = 'square';
  for (const pass of [0, 1]) {
    for (const c of state.maze.cells) {
      const px = geo.x + c.x * cell;
      const py = geo.y + c.y * cell;
      const seen = state.explored.has(cellKey(c.x, c.y));
      const segments = [];
      if (c.walls.n) segments.push([px, py, px + cell, py]);
      if (c.walls.w) segments.push([px, py, px, py + cell]);
      if (c.x === state.maze.cols - 1 && c.walls.e) segments.push([px + cell, py, px + cell, py + cell]);
      if (c.y === state.maze.rows - 1 && c.walls.s) segments.push([px, py + cell, px + cell, py + cell]);
      for (const [x1, y1, x2, y2] of segments) {
        if (pass === 0) {
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = thick + 3;
          ctx.beginPath(); ctx.moveTo(x1 + 2, y1 + 3); ctx.lineTo(x2 + 2, y2 + 3); ctx.stroke();
        } else {
          ctx.strokeStyle = seen ? '#c8a468' : '#47748a';
          ctx.lineWidth = thick;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = seen ? 'rgba(255,238,196,0.85)' : 'rgba(159,195,205,0.35)';
          ctx.lineWidth = Math.max(1.4, thick * 0.32);
          ctx.beginPath(); ctx.moveTo(x1, y1 - thick * 0.24); ctx.lineTo(x2, y2 - thick * 0.24); ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}

function drawWardens(ctx, state, geo) {
  const { cell } = geo;
  for (const warden of state.wardens) {
    const px = geo.x + warden.x * cell;
    const py = geo.y + warden.y * cell;
    const hunting = warden.mode === 'HUNTING';
    ctx.save();
    if (hunting) {
      ctx.strokeStyle = 'rgba(255,84,104,' + (0.55 + 0.35 * Math.sin(state.time * 7)) + ')';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(px, py, cell * 0.52, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = hunting ? '#5c1626' : '#2c2140';
    ctx.beginPath();
    ctx.moveTo(px, py - cell * 0.44);
    ctx.quadraticCurveTo(px + cell * 0.4, py - cell * 0.1, px + cell * 0.34, py + cell * 0.42);
    ctx.quadraticCurveTo(px, py + cell * 0.28, px - cell * 0.34, py + cell * 0.42);
    ctx.quadraticCurveTo(px - cell * 0.4, py - cell * 0.1, px, py - cell * 0.44);
    ctx.fill();
    ctx.strokeStyle = hunting ? '#ff8fa0' : '#9a86c8';
    ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = hunting ? '#ffd7dc' : '#e6defc';
    ctx.beginPath(); ctx.arc(px, py - cell * 0.14, cell * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hunting ? '#c81e3a' : '#3a2c5c';
    ctx.beginPath();
    ctx.arc(px - cell * 0.07, py - cell * 0.15, Math.max(1.6, cell * 0.045), 0, Math.PI * 2);
    ctx.arc(px + cell * 0.07, py - cell * 0.15, Math.max(1.6, cell * 0.045), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    tag(ctx, Math.max(geo.x + 72, Math.min(geo.x + geo.w - 72, px)), Math.max(geo.y + 13, py - cell * 0.72),
      (hunting ? '⚠ ' : '') + warden.name + ' · ' + warden.distance + ' cells',
      hunting ? '#a4132c' : 'rgba(44,33,64,0.92)');
  }
}

function drawPlayer(ctx, state, geo) {
  const { cell } = geo;
  const px = geo.x + state.player.x * cell;
  const py = geo.y + state.player.y * cell;
  const blink = state.invulnerable > 0 && Math.floor(state.time * 10) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.35 : 1;
  const bob = Math.sin(state.player.walkPhase) * cell * 0.035;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(px, py + cell * 0.4, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0e7d86';
  ctx.beginPath();
  ctx.moveTo(px, py - cell * 0.34 + bob);
  ctx.quadraticCurveTo(px + cell * 0.36, py, px + cell * 0.3, py + cell * 0.4);
  ctx.quadraticCurveTo(px, py + cell * 0.3, px - cell * 0.3, py + cell * 0.4);
  ctx.quadraticCurveTo(px - cell * 0.36, py, px, py - cell * 0.34 + bob);
  ctx.fill();
  ctx.strokeStyle = '#bff3f0'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#f4c99b';
  ctx.beginPath(); ctx.arc(px, py - cell * 0.18 + bob, cell * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath(); ctx.ellipse(px, py - cell * 0.32 + bob, cell * 0.34, cell * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(px - cell * 0.17, py - cell * 0.52 + bob, cell * 0.34, cell * 0.2);
  ctx.fillStyle = '#20313a';
  ctx.beginPath();
  ctx.arc(px + state.player.face * cell * 0.07 - cell * 0.06, py - cell * 0.18 + bob, Math.max(1.5, cell * 0.04), 0, Math.PI * 2);
  ctx.arc(px + state.player.face * cell * 0.07 + cell * 0.06, py - cell * 0.18 + bob, Math.max(1.5, cell * 0.04), 0, Math.PI * 2);
  ctx.fill();
  const lx = px + state.player.face * cell * 0.42;
  const ly = py + cell * 0.08 + bob;
  ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 2;
  ctx.strokeRect(lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.28);
  ctx.fillStyle = state.oil > 0 ? '#ffe9a8' : '#5f8896';
  ctx.fillRect(lx - cell * 0.07, ly - cell * 0.09, cell * 0.14, cell * 0.18);
  ctx.restore();
  tag(ctx, Math.max(geo.x + 78, Math.min(geo.x + geo.w - 78, px)), Math.max(geo.y + 13, py - cell * 0.78), 'YOU · CARTOGRAPHER', '#0e5a63');
}

export function drawMaze(ctx, state, game) {
  const geo = mazeGeometry(state);
  ctx.save();
  ctx.fillStyle = '#071c29';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16, 12);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(geo.x - 3, geo.y - 3, geo.w + 6, geo.h + 6, 6); ctx.clip();
  drawFloors(ctx, state, geo);
  drawTrailAndCurrents(ctx, state, geo);
  drawPickups(ctx, state, geo);
  drawKeysGatesExit(ctx, state, geo);
  drawWalls(ctx, state, geo);
  drawWardens(ctx, state, geo);
  drawPlayer(ctx, state, geo);
  // Lantern light: bright pool on the cartographer, the uncharted dark beyond it.
  const px = geo.x + state.player.x * geo.cell;
  const py = geo.y + state.player.y * geo.cell;
  const radius = geo.cell * (state.oil > 0 ? 6.4 : 3.2);
  const shade = ctx.createRadialGradient(px, py, radius * 0.32, px, py, radius);
  shade.addColorStop(0, 'rgba(255,214,130,0.10)');
  shade.addColorStop(0.55, 'rgba(2,12,20,0.06)');
  shade.addColorStop(1, 'rgba(2,12,20,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(geo.x - 3, geo.y - 3, geo.w + 6, geo.h + 6);
  for (const floater of state.floaters) {
    const age = state.time - floater.born;
    if (age > 1.5) continue;
    ctx.globalAlpha = 1 - age / 1.5;
    label(ctx, floater.text, geo.x + floater.x * geo.cell, geo.y + floater.y * geo.cell - age * 34,
      15, floater.color, 'center', 700);
    ctx.globalAlpha = 1;
  }
  if (game.hoverCell && game.screen === 'play') {
    const { px: hx, py: hy } = cellCenter(geo, game.hoverCell.x, game.hoverCell.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx - geo.cell * 0.46, hy - geo.cell * 0.46, geo.cell * 0.92, geo.cell * 0.92);
  }
  ctx.restore();
  if (state.banner && state.time < state.banner.until) {
    const tone = { gold: '#8a6420', danger: '#a4132c', jade: '#0d6b42', tide: '#0b5d8a' }[state.banner.tone] || '#8a6420';
    ctx.save();
    ctx.font = '700 17px Georgia, serif';
    const w = Math.max(ctx.measureText(state.banner.title).width, ctx.measureText(state.banner.detail).width) + 44;
    const bx = MAZE_BOX.x + (MAZE_BOX.w - w) / 2;
    ctx.fillStyle = tone;
    ctx.globalAlpha = 0.94;
    ctx.beginPath(); ctx.roundRect(bx, MAZE_BOX.y + 12, w, 52, 10); ctx.fill();
    ctx.globalAlpha = 1;
    label(ctx, state.banner.title, MAZE_BOX.x + MAZE_BOX.w / 2, MAZE_BOX.y + 29, 17, '#ffffff', 'center', 700);
    label(ctx, state.banner.detail, MAZE_BOX.x + MAZE_BOX.w / 2, MAZE_BOX.y + 50, 12.5, 'rgba(255,255,255,0.88)', 'center');
    ctx.restore();
  }
  return geo;
}
