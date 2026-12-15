// The game state and all its rules: levels, the timer, scoring, combos and hints.
//
// This module knows nothing about the DOM or the canvas. main.js drives it (tick, clicks, hints)
// and reads its fields to render. Everything flows from one base seed, so a level can be rebuilt
// identically on restart and the screenshots are reproducible.

import { Rng, mixSeed } from './rng.js';
import { PALETTES } from './palette.js';
import { buildScene } from './scenes.js';
import { generateDifferences } from './differ.js';

export const LEVEL_COUNT = 5;
const DIFFS_PER_LEVEL = [5, 6, 7, 8, 9];
const TIME_PER_LEVEL = [75, 82, 90, 98, 108];
const HINTS_PER_LEVEL = 3;
const HINT_LIFE = 2.6; // seconds the hint ring stays visible

const FIND_BASE = 100;
const COMBO_STEP = 25;
const WRONG_SCORE = 30;
const WRONG_TIME = 4;
const HINT_SCORE = 20;
const HINT_TIME = 6;

export class GameState {
  constructor(baseSeed) {
    this.baseSeed = baseSeed >>> 0;
    this.phase = 'title'; // title | playing | levelclear | results
    this.levelIndex = 0;
    this.resetTotals();
  }

  resetTotals() {
    this.score = 0;
    this.totalFound = 0;
    this.totalWrong = 0;
    this.bestCombo = 0;
    this.levelResults = [];
  }

  startGame() {
    this.resetTotals();
    this.levelIndex = 0;
    this.loadLevel(0);
    this.phase = 'playing';
  }

  loadLevel(i) {
    this.levelIndex = i;
    const palette = PALETTES[i % PALETTES.length];
    const sceneRng = new Rng(mixSeed(this.baseSeed, i * 2 + 1));
    const scene = buildScene(i, sceneRng, palette);
    const count = Math.min(DIFFS_PER_LEVEL[i] ?? 6, scene.items.filter((it) => it.diffable !== false).length);
    const difficulty = LEVEL_COUNT > 1 ? i / (LEVEL_COUNT - 1) : 0;
    const { leftItems, rightItems, diffs } = generateDifferences(scene, mixSeed(this.baseSeed, i * 2 + 2), count, difficulty);

    this.palette = palette;
    this.scene = scene;
    this.leftItems = leftItems;
    this.rightItems = rightItems;
    this.diffs = diffs;
    this.combo = 0;
    this.timeTotal = TIME_PER_LEVEL[i] ?? 90;
    this.timeLeft = this.timeTotal;
    this.hintsLeft = HINTS_PER_LEVEL;
    this.wrongThisLevel = 0;
    this.foundThisLevel = 0;
    this.hint = null; // { diffIndex, elapsed }
    this.levelStartScore = this.score;
  }

  get remaining() {
    return this.diffs.filter((d) => !d.found).length;
  }

  get total() {
    return this.diffs.length;
  }

  get timedLow() {
    return this.timeLeft <= 10;
  }

  /**
   * Try a click at scene coordinates on a panel ('left' | 'right').
   * Returns { hit, diff } on a find, or { hit:false } on a miss.
   */
  clickAt(panel, x, y) {
    if (this.phase !== 'playing') return { hit: false };
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < this.diffs.length; i++) {
      const d = this.diffs[i];
      if (d.found) continue;
      const p = panel === 'left' ? d.leftPos : d.rightPos;
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist <= d.radius && dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best >= 0) {
      const d = this.diffs[best];
      d.found = true;
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.score += FIND_BASE + (this.combo - 1) * COMBO_STEP;
      this.totalFound += 1;
      this.foundThisLevel += 1;
      if (this.hint && this.hint.diffIndex === best) this.hint = null;
      if (this.remaining === 0) this.finishLevel(false);
      return { hit: true, diff: d, combo: this.combo };
    }
    // miss
    this.combo = 0;
    this.score = Math.max(0, this.score - WRONG_SCORE);
    this.timeLeft = Math.max(0, this.timeLeft - WRONG_TIME);
    this.totalWrong += 1;
    this.wrongThisLevel += 1;
    return { hit: false };
  }

  /** Reveal an unfound difference. Returns the hinted diff index, or -1 if unavailable. */
  useHint() {
    if (this.phase !== 'playing' || this.hintsLeft <= 0) return -1;
    const unfound = [];
    for (let i = 0; i < this.diffs.length; i++) if (!this.diffs[i].found) unfound.push(i);
    if (unfound.length === 0) return -1;
    // deterministic choice: the unfound diff nearest the top-left reads as "next"
    unfound.sort((a, b) => (this.diffs[a].leftPos.y + this.diffs[a].leftPos.x) - (this.diffs[b].leftPos.y + this.diffs[b].leftPos.x));
    const idx = unfound[0];
    this.hint = { diffIndex: idx, elapsed: 0 };
    this.hintsLeft -= 1;
    this.score = Math.max(0, this.score - HINT_SCORE);
    this.timeLeft = Math.max(0, this.timeLeft - HINT_TIME);
    return idx;
  }

  /** Advance time; returns an event string when something notable happens. */
  tick(dt) {
    if (this.phase !== 'playing') return null;
    if (this.hint) {
      this.hint.elapsed += dt;
      if (this.hint.elapsed >= HINT_LIFE) this.hint = null;
    }
    const before = this.timeLeft;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft === 0 && before > 0) {
      this.finishLevel(true);
      return 'timeout';
    }
    // tick cue each whole second while low
    if (this.timedLow && Math.floor(before) !== Math.floor(this.timeLeft)) return 'tick';
    return null;
  }

  finishLevel(timedOut) {
    const timeBonus = timedOut ? 0 : Math.round(this.timeLeft * 4);
    this.score += timeBonus;
    this.levelResults.push({
      name: this.scene.name,
      found: this.foundThisLevel,
      total: this.total,
      wrong: this.wrongThisLevel,
      timeBonus,
      timedOut,
    });
    this.phase = 'levelclear';
    this.lastTimeBonus = timeBonus;
    this.lastTimedOut = timedOut;
  }

  /** Move on from the level-clear screen to the next level or the results. */
  advance() {
    if (this.levelIndex + 1 >= LEVEL_COUNT) {
      this.phase = 'results';
    } else {
      this.loadLevel(this.levelIndex + 1);
      this.phase = 'playing';
    }
  }

  get isLastLevel() {
    return this.levelIndex + 1 >= LEVEL_COUNT;
  }
}
