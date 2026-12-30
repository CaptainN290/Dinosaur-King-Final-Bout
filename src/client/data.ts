/// <reference types="vite/client" />
import type { Dino, Card } from '../shared/battle';
// Add content by adding one JSON file to a data folder.
const read = <T>(m: Record<string, unknown>) => Object.keys(m).sort().map(k => m[k] as T);
export const dinos = read<Dino>(import.meta.glob('../../data/dinosaurs/*.json', { eager: true, import: 'default' }));
export const cards = read<Card>(import.meta.glob('../../data/cards/*.json', { eager: true, import: 'default' }))
  .sort((a, b) => Number(!!b.starter) - Number(!!a.starter));
export const chapters = read<{ title: string; parts: { unlock?: string[] }[] }>(import.meta.glob('../../data/chapters/*.json', { eager: true, import: 'default' }));
export type Field = { id: string; name: string; sky: string; ground: string; detail: string; shape: string; boost: string };
export const fields = read<Field>(import.meta.glob('../../data/battlefields/*.json', { eager: true, import: 'default' }));
