import { chapters, cards, dinos } from './data';
import { noPoints, MAX_LEVEL, XP_PER_LEVEL, type Points } from '../shared/battle';
export type Gear = { points: Points; moves: string[] };
export type Progress = { name: string; done: number; unlocked: string[]; seen: string[]; gear: Record<string, Gear>; wins: number; losses: number; at: number; tutorial?: boolean; xp: Record<string, number> };
export type Gain = { id: string; from: number; to: number };
// Every dinosaur that fought earns experience, more for a win.
export const award = (p: Progress, team: string[], won: boolean): Gain[] => [...new Set(team)].map(id => {
  const from = p.xp[id] ?? 0, to = Math.min((MAX_LEVEL - 1) * XP_PER_LEVEL, from + (won ? 60 : 25));
  p.xp = { ...p.xp, [id]: to }; // never mutate the shared blank
  return { id, from, to };
});
const KEY = 'dkfb-story';
// The copy in memory is the truth, so play still counts if the phone refuses to store it.
export let saveStatus = 'NOT SAVED YET';
let memory = '';
function read(): Progress {
  const blank = { name: '', done: 0, unlocked: [], seen: [], gear: {}, wins: 0, losses: 0, at: 0, xp: {} };
  try { memory ||= localStorage.getItem(KEY) ?? ''; } catch { /* storage blocked */ }
  try { return { ...blank, ...JSON.parse(memory || '{}') }; } catch { return blank; }
}
function write(p: Progress) {
  memory = JSON.stringify(p);
  try { localStorage.setItem(KEY, memory); } catch { saveStatus = 'PHONE STORAGE BLOCKED'; }
}
const report = (status: number) => {
  saveStatus = status < 300 ? 'SAVED TO DATABASE' : status === 503 ? 'NO DATABASE: PHONE ONLY' : `DATABASE ERROR ${status}`;
};
const upload = (p: Progress) => fetch('/api/save', { method: 'PUT', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) })
  .then(res => report(res.status), () => { saveStatus = 'OFFLINE: PHONE ONLY'; });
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
    report(res.status);
    if (!res.ok) return;
    const remote = (await res.json()).data as Progress | null, local = read();
    if (remote && remote.at >= local.at) write(remote); else if (local.name) await upload(load());
  } catch { saveStatus = 'OFFLINE: PHONE ONLY'; }
}
export const fits = (card: string, dino: string) => { const e = cards.find(c => c.id === card)?.element; return !e || e === dinos.find(d => d.id === dino)?.element; };
export function gear(id: string): Gear {
  const g = load().gear[id] ?? { points: noPoints(), moves: ['power', 'mend', 'spark'] };
  return { ...g, moves: g.moves.map((m, i) => fits(m, id) ? m : ['power', 'mend', 'spark'][i]) };
}
export const owns = (id: string) => ['power', 'mend', 'spark', ...load().unlocked].includes(id);
export const effect = (c: { bonus?: number; heal?: number; energy?: number }) =>
  c.bonus ? `+${c.bonus} DMG` : c.heal ? `HEAL ${c.heal}` : c.energy ? `+${c.energy} EN` : 'DRAIN';
