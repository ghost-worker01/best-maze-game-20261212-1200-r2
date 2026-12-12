// config.js — the eight drowned depths, the three key-gates, tools, scoring and palette.
// One clear job: every number the rest of the game balances against lives here.

export const VIEW = { width: 1280, height: 720 };
export const MAZE_BOX = { x: 24, y: 104, w: 762, h: 540 };
export const MAP_BOX = { x: 820, y: 132, w: 420, h: 174 };

export const KEY_KINDS = [
  { id: 'brass', name: 'BRASS KEY', gate: 'BRASS GATE', color: '#e8b64c', dark: '#8a6420', glyph: 'B' },
  { id: 'coral', name: 'CORAL KEY', gate: 'CORAL GATE', color: '#ff7a5c', dark: '#93331f', glyph: 'C' },
  { id: 'jade', name: 'JADE KEY', gate: 'JADE GATE', color: '#3fd68f', dark: '#166b42', glyph: 'J' },
];

export const WARDEN_NAMES = ['VESS', 'MORROW', 'TALLOW', 'SABLE', 'ORIN', 'HUSH'];

export const RELIC_NAMES = ['Tide Astrolabe', 'Salt Choir Bell', 'Drowned Compass'];

// Eight depths: each is larger, darker, faster-flooding and better guarded than the last,
// so the campaign hardens for a reason the player can read off this table.
export const DEPTHS = [
  { name: 'The Shallow Stair', cols: 19, rows: 13, wardens: 1, tideCycle: 52, floodRows: 2, par: 95, loops: 0.10 },
  { name: 'Cistern of Echoes', cols: 21, rows: 13, wardens: 2, tideCycle: 48, floodRows: 2, par: 110, loops: 0.10 },
  { name: 'The Brine Galleries', cols: 23, rows: 15, wardens: 2, tideCycle: 44, floodRows: 3, par: 128, loops: 0.11 },
  { name: 'Vault of Wet Maps', cols: 25, rows: 15, wardens: 3, tideCycle: 41, floodRows: 3, par: 145, loops: 0.11 },
  { name: 'The Sluice Warren', cols: 25, rows: 17, wardens: 3, tideCycle: 38, floodRows: 4, par: 162, loops: 0.12 },
  { name: 'Chapel of Low Water', cols: 27, rows: 17, wardens: 4, tideCycle: 35, floodRows: 4, par: 182, loops: 0.12 },
  { name: 'The Cartographer’s Grave', cols: 29, rows: 17, wardens: 4, tideCycle: 32, floodRows: 5, par: 205, loops: 0.13 },
  { name: 'BRINEGATE ITSELF', cols: 31, rows: 19, wardens: 5, tideCycle: 29, floodRows: 5, par: 235, loops: 0.13 },
];

export const SCORE = {
  pearl: 40, relic: 750, key: 500, gate: 300, oil: 25, flare: 25,
  wardenTouch: -250, chartedCell: 6, depthClear: 2000, parBonusPerSecond: 25,
  heartKept: 400, noHitBonus: 1000,
};

export const TOOLS = [
  { id: 'flare', key: '1', name: 'FLARE', hint: 'ink the dark' },
  { id: 'chalk', key: '2', name: 'CHALK', hint: 'mark junction' },
  { id: 'rope', key: '3', name: 'ROPE', hint: 'recall anchor' },
];

export const PALETTE = {
  ink: '#eaf6f8', dim: '#9fc3cd', faint: '#5f8896',
  deep: '#04141c', panel: '#0a2a3a', panelEdge: '#1d4b61', panelSoft: '#0d3347',
  gold: '#e8b64c', coral: '#ff7a5c', jade: '#3fd68f', tide: '#2e9fd8',
  danger: '#ff5468', parchment: '#f2dfae',
};

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return m + ':' + (rest < 10 ? '0' : '') + rest.toFixed(1);
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function gradeFor(ratio, hits, chartedPct) {
  if (ratio <= 0.72 && hits === 0 && chartedPct >= 55) return 'S';
  if (ratio <= 0.9 && hits <= 1) return 'A';
  if (ratio <= 1.15) return 'B';
  if (ratio <= 1.5) return 'C';
  return 'D';
}
