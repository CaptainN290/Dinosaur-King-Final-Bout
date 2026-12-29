export type Progress = { name: string; done: number; unlocked: string[] };
const KEY = 'dkfb-story';
export function load(): Progress {
  const blank = { name: '', done: 0, unlocked: [] };
  try { return { ...blank, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return blank; }
}
export function store(p: Progress) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } }
