// Input: translate mouse and keyboard events into controller actions.
//
// Both panels share one zoom/pan "view", so a screen point is mapped to panel-local CSS pixels and
// then un-transformed into scene coordinates before it reaches the controller. The keyboard offers
// a complete alternative to the mouse: a crosshair the arrows steer, Enter to mark, plus hint, pan,
// zoom, panel-switch, next and restart.

import { SCENE_W, SCENE_H } from './scenes.js';

/** Scene coordinates of a client point within a panel canvas, accounting for the view transform. */
function toScene(canvas, clientX, clientY, view) {
  const rect = canvas.getBoundingClientRect();
  const cssX = ((clientX - rect.left) / rect.width) * SCENE_W;
  const cssY = ((clientY - rect.top) / rect.height) * SCENE_H;
  return {
    x: (cssX - view.panX) / view.zoom,
    y: (cssY - view.panY) / view.zoom,
  };
}

export function bindInput(controller, canvases) {
  const panels = { left: canvases.left, right: canvases.right };

  for (const [panel, canvas] of Object.entries(panels)) {
    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const p = toScene(canvas, e.clientX, e.clientY, controller.getView());
      controller.pointerDown(panel, p.x, p.y);
    });
    canvas.addEventListener('mousemove', (e) => {
      const p = toScene(canvas, e.clientX, e.clientY, controller.getView());
      controller.hover(panel, p.x, p.y);
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = toScene(canvas, e.clientX, e.clientY, controller.getView());
      controller.zoomAt(p.x, p.y, e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key;
    // Let the overlay buttons' default Enter/Space behaviour through when focused on a button.
    const tag = (e.target && e.target.tagName) || '';
    if ((k === 'Enter' || k === ' ') && tag === 'BUTTON') return;

    switch (k) {
      case 'ArrowLeft': controller.moveCursor(-14, 0); e.preventDefault(); break;
      case 'ArrowRight': controller.moveCursor(14, 0); e.preventDefault(); break;
      case 'ArrowUp': controller.moveCursor(0, -14); e.preventDefault(); break;
      case 'ArrowDown': controller.moveCursor(0, 14); e.preventDefault(); break;
      case 'w': case 'W': controller.pan(0, 36); break;
      case 's': case 'S': controller.pan(0, -36); break;
      case 'a': case 'A': controller.pan(36, 0); break;
      case 'd': case 'D': controller.pan(-36, 0); break;
      case '+': case '=': controller.zoomStep(1); break;
      case '-': case '_': controller.zoomStep(-1); break;
      case 'Enter': case ' ': controller.primary(); e.preventDefault(); break;
      case 'Tab': if (controller.switchPanel()) e.preventDefault(); break;
      case 'h': case 'H': controller.hint(); break;
      case 'n': case 'N': controller.next(); break;
      case 'r': case 'R': controller.restart(); break;
      case 'm': case 'M': controller.toggleMute(); break;
      case '0': controller.resetView(); break;
      default: break;
    }
  });
}
