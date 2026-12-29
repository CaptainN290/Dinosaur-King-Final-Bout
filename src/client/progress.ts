import { noPoints, type Points } from '../shared/battle';
export type Gear = { points: Points; moves: string[] };
export type Progress = { name: string; done: number; unlocked: string[]; seen: string[]; gear: Record<string, Gear> };
const KEY = 'dkfb-story';
export function load(): Progress {
  const blank = { name: '', done: 0, unlocked: [], seen: [], gear: {} };
  try { return { ...blank, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return blank; }
}
export function store(p: Progress) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } }
export const gear = (id: string): Gear => load().gear[id] ?? { points: noPoints(), moves: ['power', 'mend', 'spark'] };
export const owns = (id: string) => ['chomp', 'ace', 'paris', 'power', 'mend', 'spark', ...load().unlocked].includes(id);
export const effect = (c: { bonus?: number; heal?: number; energy?: number }) =>
  c.bonus ? `+${c.bonus} DMG` : c.heal ? `HEAL ${c.heal}` : c.energy ? `+${c.energy} EN` : 'DRAIN';
