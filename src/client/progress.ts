import { chapters, cards, dinos } from './data';
import { noPoints, type Points } from '../shared/battle';
export type Gear = { points: Points; moves: string[] };
export type Progress = { name: string; done: number; unlocked: string[]; seen: string[]; gear: Record<string, Gear>; wins: number; losses: number; at: number; tutorial?: boolean };
const KEY = 'dkfb-story';
function read(): Progress {
  const blank = { name: '', done: 0, unlocked: [], seen: [], gear: {}, wins: 0, losses: 0, at: 0 };
  try { return { ...blank, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return blank; }
}
const write = (p: Progress) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } };
const upload = (p: Progress) => fetch('/api/save', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) }).catch(() => {});
export function load(): Progress {
  const p = read();
  // Parts finished before a new reward was added still grant it.
  const earned = chapters.flatMap(c => c.parts).slice(0, p.done).flatMap(x => x.unlock ?? []);
  return { ...p, unlocked: [...new Set(earned)] };
}
export function store(p: Progress) { p.at = Date.now(); write(p); upload(p); }
// On start, keep whichever copy is newer: this phone's or the database's.
export async function sync() {
  try {
    const res = await fetch('/api/save', { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return;
    const remote = (await res.json()).data as Progress | null, local = read();
    if (remote && remote.at >= local.at) write(remote); else if (local.name) await upload(load());
  } catch { /* offline: keep playing from this phone */ }
}
export const fits = (card: string, dino: string) => { const e = cards.find(c => c.id === card)?.element; return !e || e === dinos.find(d => d.id === dino)?.element; };
export function gear(id: string): Gear {
  const g = load().gear[id] ?? { points: noPoints(), moves: ['power', 'mend', 'spark'] };
  return { ...g, moves: g.moves.map((m, i) => fits(m, id) ? m : ['power', 'mend', 'spark'][i]) };
}
export const owns = (id: string) => ['power', 'mend', 'spark', ...load().unlocked].includes(id);
export const effect = (c: { bonus?: number; heal?: number; energy?: number }) =>
  c.bonus ? `+${c.bonus} DMG` : c.heal ? `HEAL ${c.heal}` : c.energy ? `+${c.energy} EN` : 'DRAIN';
