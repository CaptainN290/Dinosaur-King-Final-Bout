import { emit, type Action } from './actions';
const MAP: Record<number, Action> = { 0: 'confirm', 9: 'confirm', 1: 'back', 12: 'prev', 14: 'prev', 13: 'next', 15: 'next' };
let held = new Set<Action>();
function poll() {
  const now = new Set<Action>();
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad) continue;
    for (const [i, a] of Object.entries(MAP)) if (pad.buttons[+i]?.pressed) now.add(a);
    const [x = 0, y = 0] = pad.axes;
    if (x < -0.5 || y < -0.5) now.add('prev');
    if (x > 0.5 || y > 0.5) now.add('next');
  }
  now.forEach(a => { if (!held.has(a)) emit(a); });
  held = now;
  requestAnimationFrame(poll);
}
poll();
