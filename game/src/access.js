// access.js — accessibility preferences for the cartographer: colour-vision
// palettes, calmer flashes, larger overlay text and an alternative set of
// walking keys. Every preference starts at the game's original behaviour, so
// the chart looks and plays exactly as before until a player asks otherwise.
// Preferences persist in localStorage when the browser allows it and fall back
// to memory, without ever blocking the game on storage.

export const ACCESS_PANEL_KEY = 'KeyO';
export const COLOUR_CYCLE_KEY = 'KeyC';
export const CALM_FLASH_KEY = 'KeyF';
export const ALT_KEYS_TOGGLE = 'KeyY';
export const TEXT_GROW_KEY = 'BracketRight';
export const TEXT_SHRINK_KEY = 'BracketLeft';
export const STORAGE_KEY = 'brinegate-access-v1';

export const COLOUR_MODES = ['original', 'deuteranopia', 'protanopia', 'tritanopia', 'high-contrast'];

const MODE_LABELS = {
  original: 'Original palette',
  deuteranopia: 'Deuteranopia friendly',
  protanopia: 'Protanopia friendly',
  tritanopia: 'Tritanopia friendly',
  'high-contrast': 'High contrast',
};

// Simplified colour-vision simulation matrices (rows are output R, G, B).
const VISION_MATRICES = {
  deuteranopia: [
    [0.625, 0.375, 0.000],
    [0.700, 0.300, 0.000],
    [0.000, 0.300, 0.700],
  ],
  protanopia: [
    [0.567, 0.433, 0.000],
    [0.558, 0.442, 0.000],
    [0.000, 0.242, 0.758],
  ],
  tritanopia: [
    [0.950, 0.050, 0.000],
    [0.000, 0.433, 0.567],
    [0.000, 0.475, 0.525],
  ],
};

// Hand-picked replacements keep the three key-gates separable by hue and by
// lightness at once, which a plain simulation matrix cannot promise.
const GATE_SUBSTITUTES = {
  deuteranopia: { '#e8b64c': '#f0c94e', '#ff7a5c': '#4ea8ff', '#3fd68f': '#ffe45c' },
  protanopia: { '#e8b64c': '#ffd23e', '#ff7a5c': '#3e9bff', '#3fd68f': '#fff06a' },
  tritanopia: { '#e8b64c': '#ffb03e', '#ff7a5c': '#ff4e6d', '#3fd68f': '#2ee6c8' },
  'high-contrast': { '#e8b64c': '#ffe600', '#ff7a5c': '#ff3b30', '#3fd68f': '#00ff85' },
};

export const ALT_KEY_DIRS = {
  KeyI: [0, -1],
  KeyK: [0, 1],
  KeyL: [1, 0],
  Numpad8: [0, -1],
  Numpad2: [0, 1],
  Numpad4: [-1, 0],
  Numpad6: [1, 0],
  Numpad7: [-1, -1],
  Numpad9: [1, -1],
  Numpad1: [-1, 1],
  Numpad3: [1, 1],
};

// KeyH would clash with nothing in the original scheme, but it reads as help;
// the alternative scheme therefore walks with I/J/K/L shifted one column, and
// J stays free for the journal in every scheme.
export const ALT_WEST_KEY = 'KeyH';
export const ALT_SPRINT_KEYS = ['ShiftLeft', 'ShiftRight', 'Numpad0'];

export function defaultAccessPrefs() {
  return {
    colourMode: 'original',
    calmFlashes: false,
    altKeys: false,
    textScale: 1,
    panelOpen: false,
  };
}

function clampTextScale(value) {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 1;
  return Math.min(1.6, Math.max(0.8, Math.round(numeric * 20) / 20));
}

export function sanitisePrefs(raw) {
  const prefs = defaultAccessPrefs();
  if (!raw || typeof raw !== 'object') return prefs;
  if (COLOUR_MODES.includes(raw.colourMode)) prefs.colourMode = raw.colourMode;
  prefs.calmFlashes = raw.calmFlashes === true;
  prefs.altKeys = raw.altKeys === true;
  prefs.textScale = clampTextScale(raw.textScale);
  prefs.panelOpen = false;
  return prefs;
}

function storageOrNull() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const probe = '__brinegate_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return localStorage;
  } catch (err) {
    return null;
  }
}

export function loadAccessPrefs() {
  const store = storageOrNull();
  if (!store) return defaultAccessPrefs();
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return defaultAccessPrefs();
    return sanitisePrefs(JSON.parse(raw));
  } catch (err) {
    return defaultAccessPrefs();
  }
}

export function saveAccessPrefs(prefs) {
  const store = storageOrNull();
  if (!store) return false;
  try {
    const { colourMode, calmFlashes, altKeys, textScale } = sanitisePrefs(prefs);
    store.setItem(STORAGE_KEY, JSON.stringify({ colourMode, calmFlashes, altKeys, textScale }));
    return true;
  } catch (err) {
    return false;
  }
}

export function cycleColourMode(prefs) {
  const at = COLOUR_MODES.indexOf(prefs.colourMode);
  prefs.colourMode = COLOUR_MODES[(at + 1) % COLOUR_MODES.length];
  saveAccessPrefs(prefs);
  return prefs.colourMode;
}

export function toggleCalmFlashes(prefs) {
  prefs.calmFlashes = !prefs.calmFlashes;
  saveAccessPrefs(prefs);
  return prefs.calmFlashes;
}

export function toggleAltKeys(prefs) {
  prefs.altKeys = !prefs.altKeys;
  saveAccessPrefs(prefs);
  return prefs.altKeys;
}

export function adjustTextScale(prefs, steps) {
  prefs.textScale = clampTextScale(prefs.textScale + steps * 0.1);
  saveAccessPrefs(prefs);
  return prefs.textScale;
}

export function toggleAccessPanel(prefs) {
  prefs.panelOpen = !prefs.panelOpen;
  return prefs.panelOpen;
}

export function colourModeLabel(mode) {
  return MODE_LABELS[mode] || MODE_LABELS.original;
}

export function parseHexColour(hex) {
  if (typeof hex !== 'string') return null;
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = parseInt(match[1], 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function channelToHex(channel) {
  const clamped = Math.min(255, Math.max(0, Math.round(channel)));
  return clamped.toString(16).padStart(2, '0');
}

export function rgbToHex(rgb) {
  return '#' + channelToHex(rgb.r) + channelToHex(rgb.g) + channelToHex(rgb.b);
}

export function transformColour(hex, mode) {
  if (!mode || mode === 'original') return hex;
  const substitutes = GATE_SUBSTITUTES[mode];
  if (substitutes && substitutes[hex]) return substitutes[hex];
  const rgb = parseHexColour(hex);
  if (!rgb) return hex;
  if (mode === 'high-contrast') {
    const lift = (channel) => (channel < 128 ? channel * 0.55 : 128 + (channel - 128) * 1.9);
    return rgbToHex({ r: lift(rgb.r), g: lift(rgb.g), b: lift(rgb.b) });
  }
  const matrix = VISION_MATRICES[mode];
  if (!matrix) return hex;
  const applyRow = (row) => row[0] * rgb.r + row[1] * rgb.g + row[2] * rgb.b;
  return rgbToHex({ r: applyRow(matrix[0]), g: applyRow(matrix[1]), b: applyRow(matrix[2]) });
}

export function accessiblePalette(palette, prefs) {
  if (!prefs || prefs.colourMode === 'original') return palette;
  const shifted = {};
  for (const [name, value] of Object.entries(palette)) {
    shifted[name] = typeof value === 'string' ? transformColour(value, prefs.colourMode) : value;
  }
  return shifted;
}

export function flashScale(prefs) {
  return prefs && prefs.calmFlashes ? 0.25 : 1;
}

export function shakeScale(prefs) {
  return prefs && prefs.calmFlashes ? 0.3 : 1;
}

export function pulseRate(prefs) {
  return prefs && prefs.calmFlashes ? 1.6 : 5;
}

export function scaledTextSize(baseSize, prefs) {
  const scale = prefs ? clampTextScale(prefs.textScale) : 1;
  return Math.round(baseSize * scale * 10) / 10;
}

export function altDirectionFor(code, prefs) {
  if (!prefs || !prefs.altKeys) return null;
  if (code === ALT_WEST_KEY) return [-1, 0];
  const dir = ALT_KEY_DIRS[code];
  return dir ? [dir[0], dir[1]] : null;
}

export function altSprintHeld(held, prefs) {
  if (!prefs || !prefs.altKeys) return false;
  return ALT_SPRINT_KEYS.some((code) => held.has(code));
}

export function accessSummaryLines(prefs) {
  return [
    'Palette: ' + colourModeLabel(prefs.colourMode) + '  (C cycles)',
    'Calm flashes: ' + (prefs.calmFlashes ? 'on — shake and pulse softened' : 'off') + '  (F toggles)',
    'Alternative keys: ' + (prefs.altKeys ? 'on — H/I/K/L and numpad walk' : 'off') + '  (Y toggles)',
    'Overlay text scale: ' + Math.round(prefs.textScale * 100) + '%  ([ shrinks, ] grows)',
    'Journal: J opens the expedition ledger; G shows the ghost trail.',
    'Preferences are kept on this device only; nothing leaves the browser.',
  ];
}

export function accessIsDefault(prefs) {
  return prefs.colourMode === 'original' && !prefs.calmFlashes && !prefs.altKeys && prefs.textScale === 1;
}

function accessText(ctx, text, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = (weight || 400) + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawAccessPanel(ctx, prefs) {
  if (!prefs.panelOpen) return;
  const x = 300;
  const y = 150;
  const w = 680;
  const h = 420;
  ctx.save();
  ctx.fillStyle = 'rgba(2,12,20,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(10,36,50,0.98)';
  ctx.strokeStyle = transformColour('#2e9fd8', prefs.colourMode);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
  accessText(ctx, 'ACCESSIBILITY', x + 36, y + 44, scaledTextSize(30, prefs), '#f2dfae', 'left', 700);
  accessText(ctx, 'O closes this panel', x + w - 36, y + 44, scaledTextSize(13, prefs), '#9fc3cd', 'right');
  const lines = accessSummaryLines(prefs);
  lines.forEach((line, i) => {
    accessText(ctx, line, x + 36, y + 104 + i * 38, scaledTextSize(16, prefs), '#eaf6f8', 'left');
  });
  const swatches = ['#e8b64c', '#ff7a5c', '#3fd68f', '#ff5468', '#2e9fd8'];
  const names = ['brass', 'coral', 'jade', 'danger', 'tide'];
  swatches.forEach((hex, i) => {
    const sx = x + 36 + i * 124;
    const sy = y + h - 74;
    ctx.fillStyle = transformColour(hex, prefs.colourMode);
    ctx.beginPath();
    ctx.roundRect(sx, sy, 104, 30, 7);
    ctx.fill();
    accessText(ctx, names[i], sx + 52, sy + 15, scaledTextSize(12.5, prefs), '#04141c', 'center', 700);
  });
  ctx.restore();
}

export function drawAccessBadge(ctx, prefs) {
  if (accessIsDefault(prefs) || prefs.panelOpen) return;
  const parts = [];
  if (prefs.colourMode !== 'original') parts.push(colourModeLabel(prefs.colourMode));
  if (prefs.calmFlashes) parts.push('calm flashes');
  if (prefs.altKeys) parts.push('alt keys');
  if (prefs.textScale !== 1) parts.push('text ' + Math.round(prefs.textScale * 100) + '%');
  if (!parts.length) return;
  const text = '♿ ' + parts.join(' · ');
  ctx.save();
  ctx.font = '700 11.5px Georgia, serif';
  const width = Math.ceil(ctx.measureText(text).width) + 22;
  ctx.fillStyle = 'rgba(8,38,54,0.92)';
  ctx.strokeStyle = '#1d4b61';
  ctx.beginPath();
  ctx.roundRect(1256 - width, 640, width, 24, 8);
  ctx.fill();
  ctx.stroke();
  accessText(ctx, text, 1256 - width / 2, 652, 11.5, '#cfe8ef', 'center', 700);
  ctx.restore();
}
