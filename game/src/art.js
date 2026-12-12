// art.js — drawing primitives and hand-drawn icons. Everything the player sees is
// vector shapes on one canvas: no image files, so the chart stays crisp at any size
// and the whole game ships in a few dozen kilobytes of readable source.

import { PALETTE } from './config.js';

export function panel(ctx, x, y, w, h, title, accent = PALETTE.gold) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,32,46,0.92)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(x + 12, y + 11, 4, 14);
  ctx.font = '700 13px Georgia, serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.textBaseline = 'middle';
  ctx.fillText(title, x + 23, y + 19);
  ctx.restore();
}

export function label(ctx, text, x, y, size = 12, color = PALETTE.dim, align = 'left', weight = 400) {
  ctx.save();
  ctx.font = weight + ' ' + size + 'px Georgia, serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function bigNumber(ctx, text, x, y, size = 30, color = PALETTE.ink, align = 'left') {
  label(ctx, text, x, y, size, color, align, 700);
}

export function meter(ctx, x, y, w, h, share, color, track = 'rgba(255,255,255,0.10)') {
  ctx.save();
  ctx.fillStyle = track;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  const filled = Math.max(0, Math.min(1, share)) * w;
  if (filled > 2) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, filled, h, h / 2); ctx.fill();
  }
  ctx.restore();
}

export function pill(ctx, x, y, w, h, text, fill, ink = '#10222b', size = 12) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.font = '700 ' + size + 'px Georgia, serif';
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
}

export function drawKeyIcon(ctx, cx, cy, size, color, held = true) {
  ctx.save();
  ctx.globalAlpha = held ? 1 : 0.32;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx - size * 0.28, cy, size * 0.3, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.02, cy);
  ctx.lineTo(cx + size * 0.55, cy);
  ctx.moveTo(cx + size * 0.34, cy);
  ctx.lineTo(cx + size * 0.34, cy + size * 0.3);
  ctx.moveTo(cx + size * 0.55, cy);
  ctx.lineTo(cx + size * 0.55, cy + size * 0.38);
  ctx.stroke();
  if (held) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(cx - size * 0.38, cy - size * 0.12, size * 0.07, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHeart(ctx, cx, cy, size, alive) {
  ctx.save();
  ctx.fillStyle = alive ? '#ff5468' : 'rgba(255,84,104,0.18)';
  ctx.strokeStyle = alive ? '#ffb3bc' : 'rgba(255,179,188,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.42);
  ctx.bezierCurveTo(cx - size * 0.72, cy - size * 0.08, cx - size * 0.34, cy - size * 0.62, cx, cy - size * 0.22);
  ctx.bezierCurveTo(cx + size * 0.34, cy - size * 0.62, cx + size * 0.72, cy - size * 0.08, cx, cy + size * 0.42);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawPearl(ctx, cx, cy, r, glow = true) {
  ctx.save();
  if (glow) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 3.2);
    g.addColorStop(0, 'rgba(255,240,200,0.5)');
    g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r * 3.2, 0, Math.PI * 2); ctx.fill();
  }
  const body = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.55, '#f2dfae');
  body.addColorStop(1, '#c9a45c');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawFlask(ctx, cx, cy, size, color = '#ffb84c') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(cx - size * 0.16, cy - size * 0.5, size * 0.32, size * 0.24, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.14, cy - size * 0.26);
  ctx.lineTo(cx + size * 0.14, cy - size * 0.26);
  ctx.lineTo(cx + size * 0.36, cy + size * 0.42);
  ctx.quadraticCurveTo(cx, cy + size * 0.58, cx - size * 0.36, cy + size * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(cx - size * 0.12, cy + size * 0.14, size * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawRelic(ctx, cx, cy, size, taken) {
  ctx.save();
  ctx.globalAlpha = taken ? 0.25 : 1;
  ctx.strokeStyle = '#c792ff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.2, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.2, cy + Math.sin(a) * size * 0.2);
    ctx.lineTo(cx + Math.cos(a) * size * 0.52, cy + Math.sin(a) * size * 0.52);
    ctx.stroke();
  }
  ctx.fillStyle = '#e9d5ff';
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function tag(ctx, cx, cy, text, fill, ink = '#ffffff') {
  ctx.save();
  ctx.font = '700 11px Georgia, serif';
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - 10, w, 20, 10); ctx.fill();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
  return w;
}
