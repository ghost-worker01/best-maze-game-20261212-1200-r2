// main.js — the game loop and rules: smooth corridor movement with wall collision,
// pickups, gates, warden touches, the tide, tools, scoring and campaign progression.
// Rendering lives in render.js/hud.js; this file only decides what happens.

import { DEPTHS, PALETTE, SCORE, VIEW, gradeFor } from './config.js';
import { cellAt, cellKey, findPath } from './maze.js';
import {
  addFloater, chartedPct, createRun, isFlooded, lockedGateCells, playerCell,
  pushBanner, pushLog, revealAround, updateTide, updateWardens,
} from './world.js';
import { SoundBank } from './audio.js';
import { attachInput, heldDirection, sprintHeld, toolAtPoint } from './input.js';
import { drawMaze, mazeGeometry } from './render.js';
import { drawFooter, drawHeader, drawKeysAndWardens, drawMinimap, drawOverlay, drawToolsAndLedger } from './hud.js';
import { applyShot } from './shots.js';
import {
  createJournal, drawJournal, evaluateAchievements, journalAnchor, journalCombo,
  journalFail, journalFinish, journalPickup, journalStep, journalSurgeSurvived,
  journalToolUsed, journalWardenTouch, toggleJournal, turnJournalPage,
} from './journal.js';
import {
  adjustTextScale, cycleColourMode, drawAccessBadge, drawAccessPanel, loadAccessPrefs,
  shakeScale, toggleAccessPanel, toggleAltKeys, toggleCalmFlashes,
} from './access.js';
import {
  createReplay, drawGhostTrail, drawReplayStrip, encodeReplay, replayMark,
  replayRecord, replaySummaryLines, toggleGhostTrail,
} from './replay.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'brinegate-1';
const shot = params.get('shot');
const shotDepth = { play: 0, cover: 2, threat: 4, end: 2 }[shot] ?? 0;

export class BrinegateGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = new SoundBank();
    this.muted = false;
    this.hoverCell = null;
    this.held = new Set();
    this.campaign = DEPTHS.map(() => null);
    this.campaignScore = 0;
    this.lastResult = null;
    this.screen = shot ? 'play' : 'title';
    this.state = createRun(shot ? shotDepth : 0, seed);
    revealAround(this.state, this.state.start.x, this.state.start.y, 3);
    // Journal, accessibility and route recording all start in their quiet
    // state: nothing extra is drawn and no key behaves differently until the
    // player summons a panel, which keeps screenshot states pixel-faithful.
    this.access = loadAccessPrefs();
    this.honourLedger = new Set();
    this.journal = createJournal(this.state.depthIndex, this.state.depth.name);
    this.replay = createReplay(this.state.depthIndex, this.state.start);
    this.lastHonourBanner = null;
    if (shot) {
      this.access.panelOpen = false;
      this.journal.open = false;
      this.replay.ghostVisible = false;
      applyShot(this, shot);
    }
    this.lastStamp = performance.now();
    this.stepAccumulator = 0;
  }

  startDepth(index, keepScore = true) {
    const carried = keepScore ? this.state.score : 0;
    this.state = createRun(index, seed);
    this.state.score = carried;
    this.state.started = true;
    // A fresh depth gets a fresh page and a fresh route ring; honours already
    // earned stay in the campaign ledger across every depth that follows.
    this.journal = createJournal(index, this.state.depth.name);
    this.replay = createReplay(index, this.state.start);
    replayMark(this.replay, 'start', this.state.start, 0);
    this.screen = 'play';
    this.lastResult = null;
    revealAround(this.state, this.state.start.x, this.state.start.y, 3);
    pushBanner(this.state, 'DEPTH ' + (index + 1) + ' — ' + this.state.depth.name.toUpperCase(),
      'Find 3 keys · open 3 gates · reach the EXIT · par ' + this.state.depth.par + 's', 'gold', 4);
    pushLog(this.state, 'Chart opened · EXIT marked · tide every ' + this.state.depth.tideCycle + 's', 'dim');
  }

  noteHonours() {
    const earned = evaluateAchievements(this.journal, this.honourLedger);
    for (const honour of earned) {
      this.lastHonourBanner = honour.name;
      pushLog(this.state, '✦ Honour earned: ' + honour.name + ' — ' + honour.deed, 'gold');
      replayMark(this.replay, 'honour', playerCell(this.state), this.state.time);
    }
    return earned;
  }

  onAccessKey(code) {
    if (code === 'KeyJ') {
      const open = toggleJournal(this.journal);
      if (open) this.access.panelOpen = false;
      return true;
    }
    if (code === 'KeyO') {
      const open = toggleAccessPanel(this.access);
      if (open) this.journal.open = false;
      return true;
    }
    if (code === 'KeyG') {
      const shown = toggleGhostTrail(this.replay);
      pushLog(this.state, shown
        ? 'Ghost trail shown — your route so far, oldest faintest'
        : 'Ghost trail hidden — the chart is clean again', 'dim');
      return true;
    }
    if (code === 'KeyC') {
      const mode = cycleColourMode(this.access);
      pushLog(this.state, 'Palette: ' + mode + ' (C cycles, O explains)', 'dim');
      return true;
    }
    if (code === 'KeyF') {
      const calm = toggleCalmFlashes(this.access);
      pushLog(this.state, calm ? 'Calm flashes on — shake softened' : 'Calm flashes off', 'dim');
      return true;
    }
    if (code === 'KeyY') {
      const alt = toggleAltKeys(this.access);
      pushLog(this.state, alt
        ? 'Alternative keys on — H/I/K/L and the numpad also walk'
        : 'Alternative keys off — WASD and arrows only', 'dim');
      return true;
    }
    if (code === 'BracketRight') { adjustTextScale(this.access, 1); return true; }
    if (code === 'BracketLeft') { adjustTextScale(this.access, -1); return true; }
    if (this.journal.open && code === 'Comma') { turnJournalPage(this.journal, -1); return true; }
    if (this.journal.open && code === 'Period') { turnJournalPage(this.journal, 1); return true; }
    return false;
  }

  onKey(code) {
    this.sound.ensure();
    if (code === 'KeyM') { this.muted = !this.muted; this.sound.muted = this.muted; return; }
    if (!shot && this.onAccessKey(code)) return;
    if (this.screen === 'title') {
      if (code === 'Enter' || code === 'Space') this.startDepth(0, false);
      return;
    }
    if (this.screen === 'clear' || this.screen === 'campaign' || this.screen === 'fail') {
      if (code === 'Enter' || code === 'Space') this.advance();
      return;
    }
    const state = this.state;
    if (code === 'KeyP' || code === 'Escape') { state.paused = !state.paused; return; }
    if (state.paused) return;
    if (code === 'KeyR') { this.startDepth(state.depthIndex); return; }
    if (code === 'Digit1') this.useTool('flare');
    if (code === 'Digit2') this.useTool('chalk');
    if (code === 'Digit3') this.useTool('rope');
    if (code === 'Space') this.dropAnchor();
  }

  advance() {
    if (this.screen === 'fail') { this.startDepth(this.state.depthIndex); return; }
    if (this.screen === 'campaign') {
      this.campaign = DEPTHS.map(() => null);
      this.campaignScore = 0;
      this.startDepth(0, false);
      return;
    }
    this.startDepth(Math.min(DEPTHS.length - 1, this.state.depthIndex + 1));
  }

  onClick(point, cell) {
    this.sound.ensure();
    if (this.screen === 'title') { this.startDepth(0, false); return; }
    if (this.screen !== 'play') { this.advance(); return; }
    const tool = toolAtPoint(point);
    if (tool) { this.useTool(tool); return; }
    if (!cell || this.state.paused) return;
    const pc = playerCell(this.state);
    const path = findPath(this.state.maze, pc.x, pc.y, cell.x, cell.y, lockedGateCells(this.state));
    if (!path) {
      pushLog(this.state, 'No open route there — a locked gate bars the way', 'danger');
      this.sound.denied();
      return;
    }
    this.state.autoPath = path.slice(1);
    pushLog(this.state, 'Course plotted: ' + (path.length - 1) + ' cells (any key takes the helm back)', 'dim');
  }

  dropAnchor() {
    const pc = playerCell(this.state);
    this.state.anchor = { ...pc };
    journalAnchor(this.journal, pc, this.state.time);
    replayMark(this.replay, 'anchor', pc, this.state.time);
    this.noteHonours();
    pushLog(this.state, '⚓ Anchor dropped — rope (3) recalls you here', 'gold');
    this.sound.chalk();
  }

  useTool(tool) {
    const state = this.state;
    if (this.screen !== 'play' || state.paused) return;
    if (state.inventory[tool] <= 0) {
      pushLog(state, 'No ' + tool + ' left — search the dead ends', 'danger');
      this.sound.denied();
      return;
    }
    const pc = playerCell(state);
    if (tool === 'chalk' && state.chalk.some((m) => m.x === pc.x && m.y === pc.y)) {
      pushLog(state, 'This junction is already chalked', 'dim');
      return;
    }
    journalToolUsed(this.journal, tool, state.time);
    replayMark(this.replay, tool, pc, state.time);
    if (tool === 'flare') {
      state.inventory.flare--;
      const fresh = revealAround(state, pc.x, pc.y, 6);
      state.score += fresh * SCORE.chartedCell;
      pushBanner(state, '✦ FLARE', fresh + ' new cells inked onto the map (+' + fresh * SCORE.chartedCell + ')', 'gold', 2.2);
      pushLog(state, 'Flare revealed ' + fresh + ' cells around you', 'gold');
      this.sound.flare();
    } else if (tool === 'chalk') {
      if (state.chalk.some((m) => m.x === pc.x && m.y === pc.y)) {
        pushLog(state, 'This junction is already chalked', 'dim');
        return;
      }
      state.inventory.chalk--;
      state.chalk.push({ ...pc });
      pushLog(state, '✕ Chalked junction — solved routes stay solved', 'dim');
      this.sound.chalk();
    } else if (tool === 'rope') {
      state.inventory.rope--;
      state.player.x = state.anchor.x + 0.5;
      state.player.y = state.anchor.y + 0.5;
      state.autoPath = [];
      state.invulnerable = Math.max(state.invulnerable, 1.2);
      pushBanner(state, '⚓ ROPE RECALL', 'Back at your anchor — the chart remembers the way', 'jade', 2.2);
      this.sound.rope();
      replayRecord(this.replay, state.anchor, state.time);
    }
    this.noteHonours();
  }

  award(points, x, y, text, color = PALETTE.gold) {
    this.state.score = Math.max(0, this.state.score + points);
    if (text) addFloater(this.state, x, y, text, color);
  }

  collectAt(pc) {
    const state = this.state;
    for (const pearl of state.pearls) {
      if (!pearl.taken && pearl.x === pc.x && pearl.y === pc.y) {
        pearl.taken = true;
        state.pearlsTaken++;
        state.combo = Math.min(8, state.combo + (state.comboTimer > 0 ? 1 : 0));
        state.comboTimer = 4;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const points = SCORE.pearl * state.combo;
        this.award(points, pc.x + 0.5, pc.y, '+' + points + ' ×' + state.combo, PALETTE.parchment);
        journalPickup(this.journal, 'pearl', 'pearl gathered at combo ×' + state.combo, state.time);
        journalCombo(this.journal, state.combo);
        this.sound.pearl(state.combo);
      }
    }
    for (const key of state.keys) {
      if (!key.held && key.x === pc.x && key.y === pc.y) {
        key.held = true;
        state.keysHeld++;
        this.award(SCORE.key, pc.x + 0.5, pc.y, '+' + SCORE.key, key.color);
        pushBanner(state, '🗝 ' + key.name + ' FOUND',
          'The ' + key.gate + ' stands on the true route — ' + state.keysHeld + ' / 3 keys held', 'gold', 3.4);
        pushLog(state, key.name + ' found · ' + (3 - state.keysHeld) + ' keys still hiding', 'gold');
        journalPickup(this.journal, 'key', key.name + ' found (' + state.keysHeld + '/3)', state.time);
        replayMark(this.replay, 'key', pc, state.time);
        this.sound.key();
      }
    }
    for (const gate of state.gates) {
      if (gate.open) continue;
      const near = Math.abs(gate.x - pc.x) + Math.abs(gate.y - pc.y) <= 1;
      if (near && state.keys[gate.index].held) {
        gate.open = true;
        state.gatesOpened++;
        this.award(SCORE.gate, gate.x + 0.5, gate.y, '+' + SCORE.gate, gate.color);
        pushBanner(state, gate.gate + ' OPEN', state.gatesOpened + ' / 3 gates open — the EXIT draws closer', 'jade', 3);
        pushLog(state, gate.gate + ' ground open on its salt hinges', 'jade');
        journalPickup(this.journal, 'gate', gate.gate + ' opened (' + state.gatesOpened + '/3)', state.time);
        replayMark(this.replay, 'gate', { x: gate.x, y: gate.y }, state.time);
        this.sound.gate();
      } else if (near && !state.keys[gate.index].held && state.time - (gate.warnedAt || -9) > 4) {
        gate.warnedAt = state.time;
        pushLog(state, '🔒 ' + gate.gate + ' needs the ' + state.keys[gate.index].name, 'danger');
        this.sound.denied();
      }
    }
    for (const relic of state.relics) {
      if (!relic.taken && relic.x === pc.x && relic.y === pc.y) {
        relic.taken = true;
        state.relicsTaken++;
        this.award(SCORE.relic, pc.x + 0.5, pc.y, '+' + SCORE.relic, '#c792ff');
        pushBanner(state, '✦ ' + relic.name.toUpperCase() + ' RECOVERED',
          'Relic ' + state.relicsTaken + ' / 3 — the drowned would want it back', 'gold', 3.2);
        journalPickup(this.journal, 'relic', relic.name + ' recovered', state.time);
        replayMark(this.replay, 'relic', pc, state.time);
        this.sound.relic();
      }
    }
    for (const oil of state.oils) {
      if (!oil.taken && oil.x === pc.x && oil.y === pc.y) {
        oil.taken = true;
        state.oil = Math.min(100, state.oil + 38);
        this.award(SCORE.oil, pc.x + 0.5, pc.y, 'OIL +38%', '#ffb84c');
        pushLog(state, 'Lantern oil refilled to ' + Math.round(state.oil) + '%', 'dim');
        journalPickup(this.journal, 'oil', 'lantern oil refilled', state.time);
        this.sound.pearl(2);
      }
    }
    for (const flare of state.flares) {
      if (!flare.taken && flare.x === pc.x && flare.y === pc.y) {
        flare.taken = true;
        state.inventory.flare++;
        this.award(SCORE.flare, pc.x + 0.5, pc.y, 'FLARE +1', '#ffd166');
        pushLog(state, 'Flare picked up — press 1 to ink the dark', 'dim');
        journalPickup(this.journal, 'flarePickup', 'spare flare gathered', state.time);
        this.sound.pearl(3);
      }
    }
    this.noteHonours();
    if (pc.x === state.exit.x && pc.y === state.exit.y) {
      if (state.gatesOpened >= 3) this.finishDepth(false);
      else pushLog(state, 'The EXIT arch is sealed until all 3 gates stand open', 'danger');
    }
  }

  hurtByWarden(warden) {
    const state = this.state;
    if (state.invulnerable > 0) return;
    state.hearts--;
    state.hits++;
    state.combo = 1;
    state.comboTimer = 0;
    state.invulnerable = 2.2;
    state.shake = 0.45;
    this.award(SCORE.wardenTouch, state.player.x, state.player.y - 0.5, SCORE.wardenTouch + '', PALETTE.danger);
    pushBanner(state, '⚠ ' + warden.name + ' CAUGHT YOU',
      state.hearts > 0 ? state.hearts + ' hearts left — recalled to your anchor' : 'No hearts left', 'danger', 3);
    pushLog(state, warden.name + ' touched you · −250 · combo broken', 'danger');
    journalWardenTouch(this.journal, warden.name, state.hearts, state.time);
    replayMark(this.replay, 'warden', playerCell(state), state.time);
    this.sound.hurt();
    if (state.hearts <= 0) { this.failDepth('The wardens took the last of your hearts.'); return; }
    state.player.x = state.anchor.x + 0.5;
    state.player.y = state.anchor.y + 0.5;
    state.autoPath = [];
  }

  failDepth(reason) {
    this.state.failed = true;
    journalFail(this.journal, reason, this.state.time);
    replayMark(this.replay, 'lost', playerCell(this.state), this.state.time);
    this.lastResult = {
      reason,
      journalEvents: this.journal.events.length,
      routeExport: encodeReplay(this.replay),
    };
    this.screen = 'fail';
    this.sound.fail();
  }

  finishDepth(fromShot) {
    const state = this.state;
    if (state.finished && !fromShot) return;
    state.finished = true;
    const parBonus = Math.max(0, Math.round((state.depth.par - state.time) * SCORE.parBonusPerSecond));
    const depthScore = SCORE.depthClear + parBonus + state.hearts * SCORE.heartKept +
      (state.hits === 0 ? SCORE.noHitBonus : 0);
    state.score += depthScore;
    this.campaignScore = state.score;
    const grade = gradeFor(state.time / state.depth.par, state.hits, chartedPct(state));
    this.campaign[state.depthIndex] = { grade, time: state.time, score: depthScore };
    journalFinish(this.journal, state.time, state.depth.par, state.hits);
    replayMark(this.replay, 'exit', state.exit, state.time);
    if (!fromShot) this.noteHonours();
    this.lastResult = {
      grade,
      depthScore,
      campaignScore: this.campaignScore,
      honours: this.honourLedger.size,
      routeLines: replaySummaryLines(this.replay, state.solution.length, state.depth.par, state.time),
      routeExport: encodeReplay(this.replay),
    };
    this.screen = state.depthIndex >= DEPTHS.length - 1 ? 'campaign' : 'clear';
    if (!fromShot) this.sound.clear();
  }

  movePlayer(dt) {
    const state = this.state;
    const dir = heldDirection(this.held, this.access);
    let vx = dir.dx;
    let vy = dir.dy;
    if (vx || vy) state.autoPath = [];
    if (!vx && !vy && state.autoPath.length) {
      const target = state.autoPath[0];
      const dx = target.x + 0.5 - state.player.x;
      const dy = target.y + 0.5 - state.player.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.06) state.autoPath.shift();
      else { vx = dx / len; vy = dy / len; }
    }
    const pc = playerCell(state);
    const flooded = isFlooded(state, pc.x, pc.y);
    const sprinting = sprintHeld(this.held, this.access) && state.stamina > 1 && (vx || vy);
    let speed = 4.35 * (flooded ? 0.52 : 1) * (sprinting ? 1.48 : 1);
    if (sprinting) state.stamina = Math.max(0, state.stamina - 26 * dt);
    else state.stamina = Math.min(100, state.stamina + 17 * dt);
    const current = state.currents.find((c) => c.x === pc.x && c.y === pc.y);
    if (current) { vx += current.dx * 0.42; vy += current.dy * 0.42; }
    const len = Math.hypot(vx, vy);
    if (len > 1) { vx /= len; vy /= len; }
    if (vx) state.player.face = vx > 0 ? 1 : -1;
    if (vx || vy) {
      state.player.walkPhase += dt * speed * 3.4;
      this.stepAccumulator += dt * speed;
      if (this.stepAccumulator > 1) { this.stepAccumulator = 0; this.sound.step(flooded); }
    }
    // Axis-separated collision against the cell walls and locked gates: the
    // cartographer slides along stone instead of sticking to it.
    const radius = 0.3;
    const tryMove = (nx, ny) => {
      const corners = [
        [nx - radius, ny - radius], [nx + radius, ny - radius],
        [nx - radius, ny + radius], [nx + radius, ny + radius],
      ];
      for (const [cx, cy] of corners) {
        const cellX = Math.floor(cx);
        const cellY = Math.floor(cy);
        if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return false;
        const gate = state.gates.find((g) => !g.open && g.x === cellX && g.y === cellY);
        if (gate) return false;
        const from = cellAt(state.maze, Math.floor(state.player.x), Math.floor(state.player.y));
        const here = cellAt(state.maze, cellX, cellY);
        if (cellX > from.x && from.walls.e) return false;
        if (cellX < from.x && from.walls.w) return false;
        if (cellY > from.y && from.walls.s) return false;
        if (cellY < from.y && from.walls.n) return false;
        if (here !== from && Math.abs(cellX - from.x) + Math.abs(cellY - from.y) > 1) return false;
      }
      return true;
    };
    const nx = state.player.x + vx * speed * dt;
    if (tryMove(nx, state.player.y)) state.player.x = nx;
    const ny = state.player.y + vy * speed * dt;
    if (tryMove(state.player.x, ny)) state.player.y = ny;
  }

  update(dt) {
    const state = this.state;
    if (this.screen !== 'play' || state.paused || shot) return;
    state.time += dt;
    state.invulnerable = Math.max(0, state.invulnerable - dt);
    state.shake = Math.max(0, state.shake - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }
    state.oil = Math.max(0, state.oil - dt * (state.surging ? 1.05 : 0.62));
    if (state.oil <= 0 && state.time - (state.darkWarnedAt || -99) > 12) {
      state.darkWarnedAt = state.time;
      pushBanner(state, '🕯 THE LANTERN IS OUT', 'Vision shrinks to a crawl — find an oil flask', 'danger', 3);
      pushLog(state, 'Lantern out · reveal radius halved', 'danger');
    }
    updateTide(state, dt,
      () => {
        pushBanner(state, '🌊 THE BRINE TIDE SURGES',
          'The low ' + state.depth.floodRows + ' rows are drowned for 7s — wade slow, oil burns fast', 'tide', 3.4);
        pushLog(state, 'Surge! Low rows flooded', 'tide');
        this.sound.surge();
      },
      () => {
        pushLog(state, 'The tide ebbs · surge survived (+' + (state.surgesSurvived * 100) + ')', 'jade');
        journalSurgeSurvived(this.journal, state.time);
        replayMark(this.replay, 'tide', playerCell(state), state.time);
        this.award(100, state.player.x, state.player.y - 0.5, '+100 SURVIVED', PALETTE.jade);
        this.sound.calm();
        this.noteHonours();
      });
    this.movePlayer(dt);
    const pc = playerCell(state);
    const key = cellKey(pc.x, pc.y);
    if (key !== state.lastCell) {
      state.lastCell = key;
      state.steps++;
      if (!state.visited.has(key)) {
        state.visited.add(key);
        state.trail.push({ ...pc });
      }
      const here = cellAt(state.maze, pc.x, pc.y);
      const wallFaces = (here.walls.n ? 1 : 0) + (here.walls.e ? 1 : 0) +
        (here.walls.s ? 1 : 0) + (here.walls.w ? 1 : 0);
      journalStep(this.journal, pc, wallFaces === 3,
        state.explored.size, state.maze.cols * state.maze.rows);
      replayRecord(this.replay, pc, state.time);
      if (state.steps % 25 === 0) this.noteHonours();
    }
    const fresh = revealAround(state, pc.x, pc.y, state.oil > 0 ? 3 : 1);
    if (fresh > 0) {
      state.chartedAwarded += fresh;
      state.score += fresh * SCORE.chartedCell;
    }
    this.collectAt(pc);
    const huntingBefore = state.wardens.filter((w) => w.mode === 'HUNTING').length;
    updateWardens(state, dt);
    if (state.wardens.filter((w) => w.mode === 'HUNTING').length > huntingBefore) this.sound.hunt();
    for (const warden of state.wardens) {
      if (Math.hypot(warden.x - state.player.x, warden.y - state.player.y) < 0.55) this.hurtByWarden(warden);
    }
    state.floaters = state.floaters.filter((f) => state.time - f.born < 1.6);
  }

  draw() {
    const ctx = this.ctx;
    const state = this.state;
    ctx.save();
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    bg.addColorStop(0, '#082636');
    bg.addColorStop(0.55, '#06202e');
    bg.addColorStop(1, '#04141c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (state.shake > 0) {
      const calm = shakeScale(this.access);
      ctx.translate(Math.sin(state.time * 70) * state.shake * 9 * calm,
        Math.cos(state.time * 83) * state.shake * 7 * calm);
    }
    drawHeader(ctx, state, this);
    drawMaze(ctx, state, this);
    // The ghost trail, journal and accessibility panel draw only after the
    // player summons them; with every toggle off this frame is the original.
    if (!shot) drawGhostTrail(ctx, this.replay, mazeGeometry(state));
    drawMinimap(ctx, state, this);
    drawKeysAndWardens(ctx, state);
    drawToolsAndLedger(ctx, state);
    drawFooter(ctx, state);
    drawOverlay(ctx, state, this);
    if (!shot) {
      drawReplayStrip(ctx, this.replay, state.solution.length, state.depth.par, state.time);
      drawAccessBadge(ctx, this.access);
      drawJournal(ctx, this.journal, this.honourLedger);
      drawAccessPanel(ctx, this.access);
    }
    ctx.restore();
  }

  frame(stamp) {
    const dt = Math.min(0.05, (stamp - this.lastStamp) / 1000);
    this.lastStamp = stamp;
    this.update(dt);
    this.draw();
    requestAnimationFrame((next) => this.frame(next));
  }
}

const canvas = document.getElementById('game');
const game = new BrinegateGame(canvas);
attachInput(canvas, game);
window.__brinegate = game;
requestAnimationFrame((stamp) => game.frame(stamp));
