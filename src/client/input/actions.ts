// Devices emit actions; scenes only listen. Add gamepad here later.
export type Action = 'confirm' | 'next' | 'prev' | 'back';
type Listener = (a: Action) => void;
const listeners = new Set<Listener>();
export const emit = (a: Action) => listeners.forEach(l => l(a));
export function onAction(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; }
const keys: Record<string, Action> = { Enter: 'confirm', Escape: 'back', Backspace: 'back', ' ': 'confirm', ArrowRight: 'next', ArrowDown: 'next', ArrowLeft: 'prev', ArrowUp: 'prev' };
window.addEventListener('keydown', e => { const a = keys[e.key]; if (a && !e.repeat) emit(a); });
