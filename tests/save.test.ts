import test from 'node:test';
import assert from 'node:assert/strict';
import { validProgress } from '../src/server/app.js';

test('saves are validated', () => {
  const ok = { name: 'A', done: 1, wins: 0, losses: 0, at: 1, unlocked: ['crush2'], seen: [], gear: {} };
  assert.equal(validProgress(ok), true);
  assert.equal(validProgress({ ...ok, unlocked: ['nope'] }), false);
  assert.equal(validProgress({ ...ok, gear: { daspletosaurus: { points: { rock: 4, paper: 0, scissors: 0, hp: 0 }, moves: ['power', 'mend', 'spark'] } } }), false);
});
