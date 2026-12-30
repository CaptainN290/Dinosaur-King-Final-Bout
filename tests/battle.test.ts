import test from 'node:test';
import assert from 'node:assert/strict';
import { fighter, playTurn, aiPick, validPoints, noPoints, type Dino, type Card, type Sign } from '../src/shared/battle.js';
import { readdirSync, readFileSync } from 'node:fs';
const all = (d: string) => readdirSync(`data/${d}`).map(x => JSON.parse(readFileSync(`data/${d}/${x}`, 'utf8')));
const dinos = all('dinosaurs'), cards = all('cards').sort((a, b) => Number(!!b.starter) - Number(!!a.starter));
const f = (id: string) => fighter((dinos as Dino[]).find(d => d.id === id)!);
const pick = (sign: Sign, special = false) => ({ sign, special });
const turn = (a: ReturnType<typeof f>, b: ReturnType<typeof f>, x: Sign, y: Sign, s = false) => playTurn(a, b, pick(x, s), pick(y), cards as Card[]);

test('winner hits with card and element bonus', () => {
  const a = f('ace'), b = f('saichania');
  turn(a, b, 'scissors', 'paper');
  assert.deepEqual([b.hp, a.energy, b.energy], [17, 1, 1]);
});
test('ties hurt but never knock out', () => {
  const a = f('chomp'), b = f('ace'); a.hp = 1;
  turn(a, b, 'rock', 'rock');
  assert.deepEqual([a.hp, b.hp, a.energy], [1, 17, 1]);
});
test('special: win uses it, loss empties it, tie keeps it', () => {
  for (const [y, hp, energy] of [['scissors', 13, 0], ['paper', 22, 0], ['rock', 21, 3]] as const) {
    const a = f('chomp'), b = f('tyrannosaurus'); a.energy = 3;
    turn(a, b, 'rock', y, true);
    assert.deepEqual([b.hp, a.energy], [hp, energy]);
  }
});
test('stat points and AI', () => {
  assert.equal(validPoints({ ...noPoints(), rock: 4 }), false);
  assert.equal(fighter(f('chomp').dino, { rock: 1, paper: 0, scissors: 0, hp: 2 }).maxHp, 26);
  assert.equal(aiPick(f('ace'), () => 0.99).sign, 'scissors');
});
