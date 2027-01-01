export type Sign = 'rock' | 'paper' | 'scissors';
export type Effect = { name: string; bonus?: number; heal?: number; energy?: number; drain?: boolean };
export type Card = Effect & { id: string; sign: Sign; starter?: boolean; short?: string; element?: string };
export type Dino = { id: string; name: string; element: string; hp: number; enemy?: boolean; later?: boolean; power: Record<Sign, number>; special: Effect };
export type Points = Record<Sign | 'hp', number>;
export type Fighter = { dino: Dino; hp: number; maxHp: number; power: Record<Sign, number>; energy: number };
export type Pick = { sign: Sign; special: boolean };

export const SIGNS: Sign[] = ['rock', 'paper', 'scissors'];
const BEATS: Record<Sign, Sign> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
const STRONG: Record<string, string> = { fire: 'grass', grass: 'water', water: 'fire', lightning: 'wind', wind: 'earth', earth: 'lightning' };
export const noPoints = (): Points => ({ rock: 0, paper: 0, scissors: 0, hp: 0 });
export const spent = (p: Points) => p.rock + p.paper + p.scissors + p.hp;
// A dinosaur gains one stat point each time it levels up.
export const MAX_LEVEL = 10, XP_PER_LEVEL = 100;
export const level = (xp = 0) => Math.min(MAX_LEVEL, 1 + Math.floor(xp / XP_PER_LEVEL));
export const budget = (xp = 0) => 2 + level(xp);
export function validPoints(p: unknown, max = 3): p is Points {
  const v = p as Points;
  return !!v && [v.rock, v.paper, v.scissors, v.hp].every(n => Number.isInteger(n) && n >= 0) && spent(v) <= max;
}
export function fighter(dino: Dino, p = noPoints()): Fighter {
  if (!validPoints(p, budget(Infinity))) throw new Error('Invalid stat points');
  const hp = dino.hp + p.hp * 2;
  const power = { rock: dino.power.rock + p.rock, paper: dino.power.paper + p.paper, scissors: dino.power.scissors + p.scissors };
  return { dino, hp, maxHp: hp, power, energy: 0 };
}
const move = (cards: Card[], s: Sign) => cards.find(c => c.sign === s)!.name;
export function aiPick(f: Fighter, rand = Math.random): Pick {
  let n = rand() * (f.power.rock + f.power.paper + f.power.scissors);
  const sign = SIGNS.find(s => (n -= f.power[s]) < 0) ?? 'scissors';
  return { sign, special: f.energy >= 3 };
}
export function playTurn(a: Fighter, b: Fighter, pa: Pick, pb: Pick, cards: Card[], foeCards = cards, boost = ''): string {
  if (a.hp <= 0 || b.hp <= 0) return 'Battle over';
  if (pa.sign === pb.sign) {
    for (const f of [a, b]) { f.hp = Math.max(1, f.hp - 1); f.energy = Math.min(3, f.energy + 1); }
    return `${move(cards, pa.sign)} meets ${move(foeCards, pb.sign)}. Clash!`;
  }
  const aWins = BEATS[pa.sign] === pb.sign;
  const w = aWins ? a : b, l = aWins ? b : a, win = aWins ? pa : pb, lose = aWins ? pb : pa;
  const armed = win.special && w.energy >= 3;
  const lostSpecial = lose.special && l.energy >= 3;
  const fx: Effect | undefined = armed ? w.dino.special : (aWins ? cards : foeCards).find(c => c.sign === win.sign);
  const dmg = w.power[win.sign] + (STRONG[w.dino.element] === l.dino.element ? 1 : 0) + (fx?.bonus ?? 0) + (w.dino.element === boost ? 1 : 0);
  l.hp = Math.max(0, l.hp - dmg);
  w.hp = Math.min(w.maxHp, w.hp + (fx?.heal ?? 0));
  w.energy = armed ? 0 : Math.min(3, w.energy + (fx?.energy ?? 0));
  l.energy = lostSpecial || fx?.drain ? 0 : Math.min(3, l.energy + 1);
  return `${w.dino.name} uses ${fx?.name}: ${dmg} damage!`;
}
