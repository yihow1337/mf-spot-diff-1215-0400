// DOUBLE TAKE — entry point and controller.
//
// Owns the canvases, the animation loop and the single "controller" object that input.js, the HUD
// buttons and the screenshot driver all talk to. State lives in state.js; this file turns state
// into pixels and turns events into state changes.

import { GameState, LEVEL_COUNT } from './state.js';
import { SCENE_W, SCENE_H } from './scenes.js';
import { hashString } from './rng.js';
import { SoundKit } from './audio.js';
import { ParticleField } from './particles.js';
import { rasteriseScene, drawMarker, drawHintRing, drawCrosshair, drawWrongMark } from './render.js';
import * as hud from './hud.js';
import { bindInput } from './input.js';
import { readShotParams, applyShot } from './shots.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const STAGE_W = 1180;
const STAGE_H = 790;

// ---- canvases ----
const leftCanvas = document.getElementById('left-canvas');
const rightCanvas = document.getElementById('right-canvas');
for (const c of [leftCanvas, rightCanvas]) {
  c.width = Math.round(SCENE_W * DPR);
  c.height = Math.round(SCENE_H * DPR);
}
const leftCtx = leftCanvas.getContext('2d');
const rightCtx = rightCanvas.getContext('2d');

// ---- seed ----
const params = readShotParams();
const urlSeed = new URLSearchParams(window.location.search).get('seed');
const baseSeed = params.seed ?? (urlSeed ? (parseInt(urlSeed, 10) >>> 0) : hashString('double-take-' + Date.now()));

// ---- runtime objects ----
const state = new GameState(baseSeed);
const sound = new SoundKit();
const fields = { left: new ParticleField(), right: new ParticleField() };
const wrongMarks = { left: [], right: [] };
let sceneCanvases = { left: null, right: null };

const view = { zoom: 1, panX: 0, panY: 0 };
const cursor = { panel: 'left', x: SCENE_W / 2, y: SCENE_H / 2 };
let activePanel = 'left';
let frozen = false;
let muted = false;
let prevPhase = 'title';
let clock = 0;

// ---- helpers ----
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function clampPan() {
  const minX = SCENE_W * (1 - view.zoom);
  const minY = SCENE_H * (1 - view.zoom);
  view.panX = clamp(view.panX, minX, 0);
  view.panY = clamp(view.panY, minY, 0);
}

function resetView() {
  view.zoom = 1; view.panX = 0; view.panY = 0;
}

/** Rebuild the cached scene artwork and HUD furniture for the current level. */
function prepareLevelVisuals() {
  sceneCanvases.left = rasteriseScene(state.scene, state.leftItems, DPR);
  sceneCanvases.right = rasteriseScene(state.scene, state.rightItems, DPR);
  hud.applyAccent(state.palette);
  hud.buildFoundDots(state);
  fields.left = new ParticleField();
  fields.right = new ParticleField();
  wrongMarks.left = [];
  wrongMarks.right = [];
  cursor.x = SCENE_W / 2;
  cursor.y = SCENE_H / 2;
  resetView();
}

function spawnFindFx(diff) {
  diff.foundAt = clock;
  const hue = state.palette.accent.h;
  fields.left.burst(diff.leftPos.x, diff.leftPos.y, hue, 1.1);
  fields.right.burst(diff.rightPos.x, diff.rightPos.y, hue, 1.1);
}

// ---- controller ----
const controller = {
  getView() { return view; },

  pointerDown(panel, x, y) {
    if (state.phase !== 'playing' || frozen) return;
    sound.resume();
    activePanel = panel;
    cursor.panel = panel; cursor.x = x; cursor.y = y;
    const res = state.clickAt(panel, x, y);
    if (res.hit) {
      spawnFindFx(res.diff);
      sound.find(res.combo);
      if (res.combo >= 3) hud.toast('Combo x' + res.combo + '!', 'good');
    } else {
      wrongMarks[panel].push({ x, y, born: clock });
      sound.wrong();
      hud.toast('Not quite', 'bad');
    }
    hud.updateHud(state);
    syncPhase(); // a final find flips the phase; show the overlay now, not next frame
  },

  hover(panel, x, y) {
    cursor.panel = panel; cursor.x = x; cursor.y = y;
    setActive(panel);
  },

  moveCursor(dx, dy) {
    cursor.panel = activePanel;
    cursor.x = clamp(cursor.x + dx, 4, SCENE_W - 4);
    cursor.y = clamp(cursor.y + dy, 4, SCENE_H - 4);
  },

  primary() {
    if (state.phase === 'title') { controller.start(); return; }
    if (state.phase === 'levelclear') { controller.next(); return; }
    if (state.phase === 'results') { controller.restart(); return; }
    controller.pointerDown(activePanel, cursor.x, cursor.y);
  },

  switchPanel() {
    if (state.phase !== 'playing') return false;
    setActive(activePanel === 'left' ? 'right' : 'left');
    return true;
  },

  pan(dx, dy) {
    if (view.zoom <= 1) return;
    view.panX += dx; view.panY += dy; clampPan();
  },

  zoomStep(dir) { controller.zoomAt(cursor.x, cursor.y, dir); },

  zoomAt(x, y, dir) {
    const old = view.zoom;
    const z = clamp(old + dir * 0.35, 1, 2.6);
    if (z === old) return;
    // keep the scene point (x, y) fixed on screen: css = pan + scene * zoom
    view.panX += x * (old - z);
    view.panY += y * (old - z);
    view.zoom = z;
    if (z === 1) resetView();
    clampPan();
  },

  resetView,

  hint() {
    if (state.phase !== 'playing' || frozen) return;
    sound.resume();
    const idx = state.useHint();
    if (idx >= 0) { sound.hint(); hud.toast('Look here…', 'info'); hud.updateHud(state); }
    else hud.toast('No hints left', 'bad');
  },

  next() {
    if (state.phase !== 'levelclear') return;
    state.advance();
    if (state.phase === 'playing') prepareLevelVisuals();
    prevPhase = state.phase;
    if (state.phase === 'results') { hud.showResults(state); sound.fanfare(); }
    else hud.hideAllOverlays();
    hud.updateHud(state);
  },

  restart() {
    sound.resume();
    state.startGame();
    prepareLevelVisuals();
    prevPhase = 'playing';
    hud.hideAllOverlays();
    hud.updateHud(state);
  },

  start() {
    sound.resume();
    state.startGame();
    prepareLevelVisuals();
    prevPhase = 'playing';
    hud.hideAllOverlays();
    hud.updateHud(state);
  },

  toggleMute() { muted = !muted; sound.setMuted(muted); hud.setMuteLabel(muted); },

  // hooks for the screenshot driver
  freeze() { frozen = true; },
  hideOverlays() { hud.hideAllOverlays(); },
  showTitle() { hud.showTitle(); },
  showResults(s) { hud.showResults(s); },
  markFoundVisual(idx) { state.diffs[idx].foundAt = -999; },
  get state() { return state; },
  levelCount: LEVEL_COUNT,
};

function setActive(panel) {
  activePanel = panel;
  document.getElementById('panel-left').classList.toggle('active', panel === 'left');
  document.getElementById('panel-right').classList.toggle('active', panel === 'right');
}

// ---- rendering ----
function drawPanel(ctx, canvas, sceneCanvas, panel) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.translate(view.panX, view.panY);
  ctx.scale(view.zoom, view.zoom);

  if (sceneCanvas) ctx.drawImage(sceneCanvas, 0, 0, SCENE_W, SCENE_H);

  // found markers
  for (const d of state.diffs) {
    if (!d.found) continue;
    const pos = panel === 'left' ? d.leftPos : d.rightPos;
    const age = clock - (d.foundAt ?? clock);
    drawMarker(ctx, pos.x, pos.y, d.radius, age, state.palette.accent);
  }
  // hint ring
  if (state.hint) {
    const d = state.diffs[state.hint.diffIndex];
    const pos = panel === 'left' ? d.leftPos : d.rightPos;
    drawHintRing(ctx, pos.x, pos.y, d.radius, state.hint.elapsed, 2.6);
  }
  // particles
  fields[panel].draw(ctx);
  // wrong marks
  for (const w of wrongMarks[panel]) drawWrongMark(ctx, w.x, w.y, clock - w.born, 0.6);
  // crosshair on the active panel during play
  if (panel === activePanel && state.phase === 'playing') {
    drawCrosshair(ctx, cursor.x, cursor.y, state.palette.accent);
  }
}

function render() {
  drawPanel(leftCtx, leftCanvas, sceneCanvases.left, 'left');
  drawPanel(rightCtx, rightCanvas, sceneCanvases.right, 'right');
}

/** Run a phase transition's one-time side effects (overlays, sound) exactly once. */
function syncPhase() {
  if (state.phase === prevPhase) return;
  if (state.phase === 'levelclear') {
    hud.showLevelClear(state);
    if (state.lastTimedOut) sound.wrong(); else sound.levelClear();
  } else if (state.phase === 'results') {
    hud.showResults(state);
    sound.fanfare();
  }
  prevPhase = state.phase;
}

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;

  if (!frozen && state.phase === 'playing') {
    const ev = state.tick(dt);
    if (ev === 'tick') sound.tick();
    if (ev === 'timeout') hud.toast("Time's up!", 'bad');
  }
  fields.left.update(dt);
  fields.right.update(dt);
  for (const p of ['left', 'right']) wrongMarks[p] = wrongMarks[p].filter((w) => clock - w.born < 0.6);

  syncPhase();
  render();
  if (state.phase === 'playing') hud.updateHud(state);
  requestAnimationFrame(frame);
}

// ---- fit the stage to the window ----
function fitStage() {
  const pad = 24;
  const k = Math.min((window.innerWidth - pad) / STAGE_W, (window.innerHeight - pad) / STAGE_H, 1);
  document.getElementById('stage').style.transform = `scale(${k})`;
}
window.addEventListener('resize', fitStage);

// ---- boot ----
function boot() {
  hud.initHud();
  bindInput(controller, { left: leftCanvas, right: rightCanvas });
  // After a button click, drop focus so keyboard play (Enter/arrows) isn't captured by the button.
  const wire = (id, fn) => {
    const el = document.getElementById(id);
    el.addEventListener('click', (e) => { fn(); e.currentTarget.blur(); });
  };
  wire('start-btn', () => controller.start());
  wire('next-btn', () => controller.next());
  wire('again-btn', () => controller.restart());
  wire('hint-btn', () => controller.hint());
  wire('mute-btn', () => controller.toggleMute());
  setActive('left');
  fitStage();

  // Screenshot mode drives the real game into a fixed state; otherwise show the title.
  const handled = applyShot(params.shot, params, {
    state,
    levelCount: LEVEL_COUNT,
    markFoundVisual: controller.markFoundVisual,
    freeze: controller.freeze,
    hideOverlays: controller.hideOverlays,
    showTitle: controller.showTitle,
    showResults: controller.showResults,
  });
  if (handled && params.shot && params.shot !== 'title') {
    prepareLevelVisuals();
    if (params.shot !== 'results') {
      hud.applyAccent(state.palette);
      hud.hideAllOverlays();
    }
    hud.updateHud(state);
    prevPhase = state.phase;
  } else if (!handled) {
    hud.showTitle();
  }

  // A small inspection hook for automated play-testing (opt-in via ?debug=1). It only reads/drives
  // the public controller; it is inert unless the flag is present and loads nothing.
  if (new URLSearchParams(window.location.search).get('debug') === '1') {
    window.__dt = { controller, state, view, cursor: () => cursor };
  }

  requestAnimationFrame(frame);
}

boot();
