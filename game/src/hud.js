// The HUD: everything drawn with the DOM rather than the canvas — the header readouts, the timer
// bar, the found-dots down the divider, the toast, and the three full-screen overlays (title,
// level-clear, results). main.js calls these to mirror the game state; nothing here mutates state.

import { css } from './palette.js';
import { LEVEL_COUNT } from './state.js';

const dom = {};

export function initHud() {
  const ids = [
    'level-num', 'level-name', 'level-dots', 'remaining', 'found-count', 'total-count',
    'timer', 'timer-fill', 'timer-text', 'combo-wrap', 'combo', 'score', 'hint-btn',
    'hint-count', 'mute-btn', 'found-dots', 'message', 'title-screen', 'level-screen',
    'results-screen', 'level-title', 'lc-found', 'lc-bonus', 'lc-score', 'final-score',
    'results-table', 'next-btn',
  ];
  for (const id of ids) dom[id] = document.getElementById(id);

  // level progress pips
  dom['level-dots'].innerHTML = '';
  for (let i = 0; i < LEVEL_COUNT; i++) dom['level-dots'].appendChild(document.createElement('i'));
}

/** Tint the whole UI with the current level's accent colour. */
export function applyAccent(palette) {
  document.documentElement.style.setProperty('--accent', css(palette.accent));
}

/** Rebuild the per-difference dots down the centre divider for a fresh level. */
export function buildFoundDots(state) {
  const box = dom['found-dots'];
  box.innerHTML = '';
  for (let i = 0; i < state.total; i++) box.appendChild(document.createElement('i'));
}

function updateLevelDots(state) {
  const pips = dom['level-dots'].children;
  for (let i = 0; i < pips.length; i++) {
    pips[i].className = i < state.levelIndex ? 'done' : i === state.levelIndex ? 'on' : '';
  }
}

/** Refresh every live readout from state. */
export function updateHud(state) {
  dom['level-num'].textContent = String(state.levelIndex + 1);
  dom['level-name'].textContent = state.scene ? state.scene.name : '';
  dom['remaining'].textContent = String(state.remaining);
  dom['found-count'].textContent = String(state.total - state.remaining);
  dom['total-count'].textContent = String(state.total);
  dom['score'].textContent = String(state.score);
  updateLevelDots(state);

  const comboWrap = dom['combo-wrap'];
  if (state.combo >= 2) {
    comboWrap.classList.add('on');
    dom['combo'].textContent = 'x' + state.combo;
  } else {
    comboWrap.classList.remove('on');
  }

  const frac = state.timeTotal > 0 ? Math.max(0, state.timeLeft / state.timeTotal) : 0;
  dom['timer-fill'].style.transform = `scaleX(${frac})`;
  dom['timer-text'].textContent = Math.ceil(state.timeLeft) + 's';
  dom['timer'].classList.toggle('low', state.timedLow);

  dom['hint-count'].textContent = String(state.hintsLeft);
  dom['hint-btn'].disabled = state.hintsLeft <= 0 || state.phase !== 'playing';

  // found dots
  const dots = dom['found-dots'].children;
  for (let i = 0; i < dots.length; i++) {
    dots[i].classList.toggle('found', state.diffs[i] && state.diffs[i].found);
  }
}

export function setMuteLabel(muted) {
  dom['mute-btn'].textContent = muted ? '♪̷' : '♪';
  dom['mute-btn'].style.opacity = muted ? '0.5' : '1';
}

let toastTimer = 0;
/** A brief banner near the top: kind ∈ good | bad | info. */
export function toast(text, kind = 'info') {
  const el = dom['message'];
  el.textContent = text;
  el.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = kind; }, 1100);
}

function hideOverlays() {
  dom['title-screen'].classList.remove('show');
  dom['level-screen'].classList.remove('show');
  dom['results-screen'].classList.remove('show');
}

export function showTitle() {
  hideOverlays();
  dom['title-screen'].classList.add('show');
}

export function hideAllOverlays() {
  hideOverlays();
}

export function showLevelClear(state) {
  hideOverlays();
  const r = state.levelResults[state.levelResults.length - 1];
  dom['level-title'].textContent = r.timedOut ? "Time's Up!" : (state.isLastLevel ? 'Final Level Cleared!' : 'Level Cleared!');
  dom['lc-found'].textContent = `${r.found}/${r.total}`;
  dom['lc-bonus'].textContent = '+' + r.timeBonus;
  dom['lc-score'].textContent = String(state.score);
  dom['next-btn'].textContent = state.isLastLevel ? 'See Results ▶' : 'Next Level ▶';
  dom['level-screen'].classList.add('show');
}

export function showResults(state) {
  hideOverlays();
  dom['final-score'].textContent = String(state.score);
  const rows = state.levelResults.map((r, i) => {
    const perfect = r.found === r.total && !r.timedOut;
    return `<tr>
      <td>${i + 1}. ${r.name} ${perfect ? '<span class="star">★</span>' : ''}</td>
      <td class="num">${r.found}/${r.total}</td>
      <td class="num">${r.wrong} miss</td>
      <td class="num">+${r.timeBonus}</td>
    </tr>`;
  }).join('');
  dom['results-table'].innerHTML =
    `<tr><th>Level</th><th class="num">Found</th><th class="num">Misses</th><th class="num">Bonus</th></tr>${rows}`;
  dom['results-screen'].classList.add('show');
}
