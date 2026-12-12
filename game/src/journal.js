// journal.js — the expedition journal: a faithful ledger of one depth's run and
// the campaign-wide honours it earns. The journal never steers the game; it only
// remembers, so a cartographer can audit a route after the tide has had its say.
// The overlay is hidden until summoned, leaving the chart itself untouched.

export const JOURNAL_TOGGLE_KEY = 'KeyJ';
export const JOURNAL_PAGE_SIZE = 9;

const TOOL_KINDS = ['flare', 'chalk', 'rope'];
const PICKUP_KINDS = ['pearl', 'relic', 'oil', 'flarePickup', 'key', 'gate'];

// Each honour names the deed, the threshold that proves it and the field of the
// journal it reads, so progress can be shown honestly before it is earned.
export const ACHIEVEMENTS = [
  { id: 'first-ink', name: 'First Ink', deed: 'Chart 25 cells of one depth', field: 'cellsCharted', goal: 25 },
  { id: 'half-chart', name: 'Half the Drowned Chart', deed: 'Chart half of one depth', field: 'chartedShare', goal: 50 },
  { id: 'nearly-whole', name: 'Nearly Whole', deed: 'Chart 85 percent of one depth', field: 'chartedShare', goal: 85 },
  { id: 'long-walk', name: 'The Long Walk', deed: 'Take 300 counted steps in one depth', field: 'steps', goal: 300 },
  { id: 'marathon', name: 'Salt Marathon', deed: 'Take 600 counted steps in one depth', field: 'steps', goal: 600 },
  { id: 'keybearer', name: 'Keybearer', deed: 'Hold all three keys at once', field: 'keysFound', goal: 3 },
  { id: 'gatekeeper', name: 'Gatekeeper', deed: 'Open all three gates of a depth', field: 'gatesOpened', goal: 3 },
  { id: 'relic-keeper', name: 'Keeper of Relics', deed: 'Recover all three named relics', field: 'relicsFound', goal: 3 },
  { id: 'pearl-diver', name: 'Pearl Diver', deed: 'Gather 20 pearls in one depth', field: 'pearlsFound', goal: 20 },
  { id: 'pearl-hoard', name: 'The Pearl Hoard', deed: 'Gather 40 pearls in one depth', field: 'pearlsFound', goal: 40 },
  { id: 'flare-hand', name: 'Flare Hand', deed: 'Burn three flares in one depth', field: 'flaresUsed', goal: 3 },
  { id: 'chalk-line', name: 'Chalk Line', deed: 'Mark five junctions with chalk', field: 'chalksUsed', goal: 5 },
  { id: 'rope-trick', name: 'Rope Trick', deed: 'Recall to the anchor twice', field: 'ropesUsed', goal: 2 },
  { id: 'dead-end-scholar', name: 'Dead-End Scholar', deed: 'Visit eight dead ends', field: 'deadEndsVisited', goal: 8 },
  { id: 'tide-rider', name: 'Tide Rider', deed: 'Survive two brine surges', field: 'surgesSurvived', goal: 2 },
  { id: 'untouched', name: 'Untouched', deed: 'Finish a depth without a warden touch', field: 'cleanFinish', goal: 1 },
  { id: 'swift-ink', name: 'Swift Ink', deed: 'Finish a depth inside its par time', field: 'underParFinish', goal: 1 },
  { id: 'anchor-keeper', name: 'Anchor Keeper', deed: 'Drop the anchor six times', field: 'anchorsDropped', goal: 6 },
  { id: 'combo-weaver', name: 'Combo Weaver', deed: 'Reach a pearl combo of six', field: 'bestComboSeen', goal: 6 },
  { id: 'oil-keeper', name: 'Oil Keeper', deed: 'Refill the lantern three times', field: 'oilsFound', goal: 3 },
];

function blankToolCounts() {
  return { flare: 0, chalk: 0, rope: 0 };
}

function blankPickupCounts() {
  return { pearl: 0, relic: 0, oil: 0, flarePickup: 0, key: 0, gate: 0 };
}

export function createJournal(depthIndex, depthName) {
  return {
    depthIndex,
    depthName: depthName || 'Unnamed depth',
    open: false,
    page: 0,
    steps: 0,
    revisits: 0,
    cellsCharted: 0,
    chartedShare: 0,
    deadEndsVisited: 0,
    deadEndCells: new Set(),
    visitedCells: new Set(),
    keysFound: 0,
    gatesOpened: 0,
    relicsFound: 0,
    pearlsFound: 0,
    oilsFound: 0,
    flaresUsed: 0,
    chalksUsed: 0,
    ropesUsed: 0,
    anchorsDropped: 0,
    wardenTouches: 0,
    surgesSurvived: 0,
    bestComboSeen: 1,
    cleanFinish: 0,
    underParFinish: 0,
    finished: false,
    failed: false,
    finishTime: null,
    events: [],
    unlocked: new Set(),
    tools: blankToolCounts(),
    pickups: blankPickupCounts(),
  };
}

export function journalNote(journal, kind, text, atSeconds) {
  const stamp = typeof atSeconds === 'number' && Number.isFinite(atSeconds) ? atSeconds : 0;
  journal.events.push({ kind, text, at: Math.round(stamp * 10) / 10 });
  if (journal.events.length > 240) journal.events.splice(0, journal.events.length - 240);
  return journal.events[journal.events.length - 1];
}

export function journalStep(journal, cell, isDeadEnd, exploredCount, totalCells) {
  const key = cell.x + ',' + cell.y;
  journal.steps++;
  if (journal.visitedCells.has(key)) journal.revisits++;
  else journal.visitedCells.add(key);
  if (isDeadEnd && !journal.deadEndCells.has(key)) {
    journal.deadEndCells.add(key);
    journal.deadEndsVisited = journal.deadEndCells.size;
  }
  if (typeof exploredCount === 'number') journal.cellsCharted = exploredCount;
  if (typeof totalCells === 'number' && totalCells > 0) {
    journal.chartedShare = Math.floor((journal.cellsCharted / totalCells) * 100);
  }
  return journal.steps;
}

export function journalToolUsed(journal, tool, atSeconds) {
  if (!TOOL_KINDS.includes(tool)) return null;
  journal.tools[tool]++;
  if (tool === 'flare') journal.flaresUsed = journal.tools.flare;
  if (tool === 'chalk') journal.chalksUsed = journal.tools.chalk;
  if (tool === 'rope') journal.ropesUsed = journal.tools.rope;
  return journalNote(journal, 'tool', tool + ' used (' + journal.tools[tool] + ' this depth)', atSeconds);
}

export function journalPickup(journal, kind, label, atSeconds) {
  if (!PICKUP_KINDS.includes(kind)) return null;
  journal.pickups[kind]++;
  if (kind === 'pearl') journal.pearlsFound = journal.pickups.pearl;
  if (kind === 'relic') journal.relicsFound = journal.pickups.relic;
  if (kind === 'oil') journal.oilsFound = journal.pickups.oil;
  if (kind === 'key') journal.keysFound = journal.pickups.key;
  if (kind === 'gate') journal.gatesOpened = journal.pickups.gate;
  return journalNote(journal, 'pickup', label || kind + ' gathered', atSeconds);
}

export function journalAnchor(journal, cell, atSeconds) {
  journal.anchorsDropped++;
  return journalNote(journal, 'anchor',
    'anchor dropped at ' + cell.x + ',' + cell.y + ' (#' + journal.anchorsDropped + ')', atSeconds);
}

export function journalWardenTouch(journal, wardenName, heartsLeft, atSeconds) {
  journal.wardenTouches++;
  return journalNote(journal, 'warden',
    wardenName + ' touched the cartographer; ' + heartsLeft + ' hearts remain', atSeconds);
}

export function journalSurgeSurvived(journal, atSeconds) {
  journal.surgesSurvived++;
  return journalNote(journal, 'tide', 'surge survived (#' + journal.surgesSurvived + ')', atSeconds);
}

export function journalCombo(journal, combo) {
  if (typeof combo === 'number' && combo > journal.bestComboSeen) journal.bestComboSeen = combo;
  return journal.bestComboSeen;
}

export function journalFinish(journal, seconds, parSeconds, hits) {
  journal.finished = true;
  journal.finishTime = seconds;
  if (hits === 0) journal.cleanFinish = 1;
  if (typeof parSeconds === 'number' && seconds <= parSeconds) journal.underParFinish = 1;
  return journalNote(journal, 'finish',
    'depth charted in ' + seconds.toFixed(1) + 's against par ' + parSeconds + 's', seconds);
}

export function journalFail(journal, reason, atSeconds) {
  journal.failed = true;
  return journalNote(journal, 'fail', reason || 'the chart was lost', atSeconds);
}

export function achievementProgress(journal, honour) {
  const value = journal[honour.field];
  const current = typeof value === 'number' ? value : 0;
  return {
    id: honour.id,
    name: honour.name,
    deed: honour.deed,
    current: Math.min(current, honour.goal),
    goal: honour.goal,
    earned: current >= honour.goal,
    share: honour.goal > 0 ? Math.min(1, current / honour.goal) : 0,
  };
}

export function evaluateAchievements(journal, ledger) {
  const newlyEarned = [];
  for (const honour of ACHIEVEMENTS) {
    const progress = achievementProgress(journal, honour);
    if (!progress.earned) continue;
    if (journal.unlocked.has(honour.id)) continue;
    journal.unlocked.add(honour.id);
    if (ledger && !ledger.has(honour.id)) {
      ledger.add(honour.id);
      newlyEarned.push(progress);
    } else if (!ledger) {
      newlyEarned.push(progress);
    }
  }
  return newlyEarned;
}

export function journalSummaryLines(journal) {
  const toolLine = 'flare ×' + journal.tools.flare + ' · chalk ×' + journal.tools.chalk +
    ' · rope ×' + journal.tools.rope;
  const haulLine = 'pearls ' + journal.pearlsFound + ' · relics ' + journal.relicsFound +
    ' · oil ' + journal.oilsFound + ' · flare pickups ' + journal.pickups.flarePickup;
  return [
    'Depth ' + (journal.depthIndex + 1) + ' — ' + journal.depthName,
    'steps ' + journal.steps + ' · revisits ' + journal.revisits +
      ' · distinct cells ' + journal.visitedCells.size,
    'charted ' + journal.cellsCharted + ' cells (' + journal.chartedShare + '%)' +
      ' · dead ends ' + journal.deadEndsVisited,
    'keys ' + journal.keysFound + '/3 · gates ' + journal.gatesOpened + '/3',
    'tools: ' + toolLine,
    'haul: ' + haulLine,
    'warden touches ' + journal.wardenTouches + ' · surges survived ' + journal.surgesSurvived,
    'anchors ' + journal.anchorsDropped + ' · best combo ×' + journal.bestComboSeen,
    'honours earned this depth: ' + journal.unlocked.size + ' of ' + ACHIEVEMENTS.length,
  ];
}

export function journalEventLines(journal, limit) {
  const count = typeof limit === 'number' && limit > 0 ? limit : JOURNAL_PAGE_SIZE;
  return journal.events.slice(-count).map((event) =>
    event.at.toFixed(1) + 's  ' + event.kind.padEnd(7) + '  ' + event.text);
}

export function toggleJournal(journal) {
  journal.open = !journal.open;
  if (journal.open) journal.page = 0;
  return journal.open;
}

export function journalPageCount(journal) {
  return Math.max(1, Math.ceil(ACHIEVEMENTS.length / JOURNAL_PAGE_SIZE));
}

export function turnJournalPage(journal, direction) {
  const pages = journalPageCount(journal);
  journal.page = ((journal.page + direction) % pages + pages) % pages;
  return journal.page;
}

function journalText(ctx, text, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = (weight || 400) + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawJournal(ctx, journal, ledger) {
  if (!journal.open) return;
  const x = 190;
  const y = 72;
  const w = 900;
  const h = 576;
  ctx.save();
  ctx.fillStyle = 'rgba(2,12,20,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(10,36,50,0.98)';
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
  journalText(ctx, 'EXPEDITION JOURNAL', x + 36, y + 40, 30, '#f2dfae', 'left', 700);
  journalText(ctx, 'J closes · , and . turn the honours page', x + w - 36, y + 40, 13, '#9fc3cd', 'right');
  const summary = journalSummaryLines(journal);
  summary.forEach((line, i) => {
    journalText(ctx, line, x + 36, y + 84 + i * 24, 15, i === 0 ? '#eaf6f8' : '#cfe8ef', 'left', i === 0 ? 700 : 400);
  });
  const ledgerCount = ledger ? ledger.size : journal.unlocked.size;
  journalText(ctx, 'Campaign honours: ' + ledgerCount + ' of ' + ACHIEVEMENTS.length,
    x + 36, y + 84 + summary.length * 24 + 8, 15, '#e8b64c', 'left', 700);
  const start = journal.page * JOURNAL_PAGE_SIZE;
  const page = ACHIEVEMENTS.slice(start, start + JOURNAL_PAGE_SIZE);
  page.forEach((honour, i) => {
    const progress = achievementProgress(journal, honour);
    const rowY = y + 356 + i * 26;
    const earned = ledger ? ledger.has(honour.id) : progress.earned;
    journalText(ctx, earned ? '✦' : '·', x + 40, rowY, 16, earned ? '#3fd68f' : '#5f8896', 'center', 700);
    journalText(ctx, honour.name, x + 64, rowY, 14.5, earned ? '#eaf6f8' : '#9fc3cd', 'left', 700);
    journalText(ctx, honour.deed, x + 300, rowY, 13.5, '#9fc3cd', 'left');
    journalText(ctx, progress.current + ' / ' + progress.goal, x + w - 150, rowY, 13.5, '#f2dfae', 'right', 700);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x + w - 132, rowY - 4, 96, 8);
    ctx.fillStyle = earned ? '#3fd68f' : '#2e9fd8';
    ctx.fillRect(x + w - 132, rowY - 4, Math.round(96 * progress.share), 8);
  });
  journalText(ctx, 'Honours page ' + (journal.page + 1) + ' of ' + journalPageCount(journal),
    x + w - 36, y + h - 24, 12.5, '#5f8896', 'right');
  const recent = journalEventLines(journal, 3);
  recent.forEach((line, i) => {
    journalText(ctx, line, x + 36, y + h - 66 + i * 20, 12, '#7fa8b5', 'left');
  });
  ctx.restore();
}
