import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
test('chapters only use known dinosaurs and cards', () => {
  const ids = new Set(['dinosaurs', 'cards'].flatMap(d => readdirSync(`data/${d}`).map(f => json(`data/${d}/${f}`))).map((d: { id: string }) => d.id));
  for (const f of readdirSync('data/chapters'))
    for (const p of json(`data/chapters/${f}`).parts)
      for (const id of [p.battle?.foe, ...(p.unlock ?? [])]) if (id) assert.ok(ids.has(id), id);
});
