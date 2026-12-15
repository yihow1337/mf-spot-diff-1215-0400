// Deterministic screenshot setups, selected by the URL (?shot=play&level=1&seed=7).
//
// The maker's screenshots must show real renders of this code, so rather than drawing a fake,
// shots.js drives the actual game into a fixed, reproducible state: it loads a chosen level, marks
// a chosen set of differences as found (leaving several unfound), freezes the clock, and optionally
// raises a hint ring. The rendering path is exactly the one a player sees.

/** Parse the shot parameters from the current location. */
export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  const seed = q.has('seed') ? (parseInt(q.get('seed'), 10) >>> 0) : null;
  const level = q.has('level') ? Math.max(0, parseInt(q.get('level'), 10) || 0) : null;
  return { shot, seed, level };
}

/**
 * Apply a shot to the running game. `ctx` gives shots.js the few hooks it needs without exposing
 * the whole controller: load a level, mark finds, raise a hint, freeze the clock and set the view.
 */
export function applyShot(name, params, ctx) {
  if (!name) return false;
  const { state } = ctx;

  if (name === 'title') {
    ctx.showTitle();
    return true;
  }

  if (name === 'results') {
    // Fabricate a full playthrough's worth of results for the summary screen.
    state.startGame();
    for (let i = 0; i < ctx.levelCount; i++) {
      state.loadLevel(i);
      const total = state.total;
      const found = Math.max(total - (i % 2), Math.round(total * 0.9));
      state.levelResults.push({
        name: state.scene.name,
        found: Math.min(found, total),
        total,
        wrong: (i * 2) % 4,
        timeBonus: 80 + i * 30,
        timedOut: false,
      });
      state.score += 400 + i * 120 + (80 + i * 30);
    }
    state.levelIndex = ctx.levelCount - 1;
    ctx.showResults(state);
    return true;
  }

  // Gameplay shots: play (default) and hint.
  const level = params.level ?? 1;
  state.startGame();
  state.loadLevel(level);
  state.phase = 'playing';

  // Mark a readable subset found: a little over half, chosen by reading order so the
  // unfound ones are spread across the scene.
  const order = state.diffs
    .map((d, i) => ({ i, k: d.leftPos.y * 2 + d.leftPos.x }))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.i);
  const findCount = Math.max(2, Math.round(state.total * 0.55));
  for (let n = 0; n < findCount; n++) {
    const idx = order[n];
    state.diffs[idx].found = true;
    ctx.markFoundVisual(idx);
    state.combo += 1;
    state.score += 100 + (state.combo - 1) * 25;
    state.totalFound += 1;
  }
  state.bestCombo = state.combo;
  state.timeLeft = Math.round(state.timeTotal * 0.62);

  if (name === 'hint') {
    // raise a hint ring on the first still-unfound difference
    const unfound = state.diffs.findIndex((d) => !d.found);
    if (unfound >= 0) {
      state.hint = { diffIndex: unfound, elapsed: 0.9 };
      state.hintsLeft -= 1;
    }
    state.timeLeft = 9; // show the low-time pulse too
  }

  ctx.freeze();
  ctx.hideOverlays();
  return true;
}
