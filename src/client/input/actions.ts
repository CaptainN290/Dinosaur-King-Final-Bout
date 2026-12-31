// Devices emit actions; scenes only listen. Add gamepad here later.
export type Action = 'confirm' | 'next' | 'prev' | 'back';
type Listener = (a: Action) => void;
const listeners = new Set<Listener>();
let modal: Listener | null = null;
export const emit = (a: Action) => modal ? modal(a) : listeners.forEach(l => l(a));
// An overlay takes every action until it gives control back.
export function takeOver(l: Listener) { modal = l; return () => { modal = null; }; }
export function onAction(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; }
const keys: Record<string, Action> = { Enter: 'confirm', Escape: 'back', Backspace: 'back', ' ': 'confirm', ArrowRight: 'next', ArrowDown: 'next', ArrowLeft: 'prev', ArrowUp: 'prev' };
window.addEventListener('keydown', e => { const a = keys[e.key]; if (a && !e.repeat) emit(a); });
