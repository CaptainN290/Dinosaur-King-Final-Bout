import Phaser from 'phaser';
import dinoData from '../../../data/dinosaurs.json';
import cardData from '../../../data/cards.json';
import { SIGNS, fighter, spent, noPoints, type Dino, type Card } from '../../shared/battle';
import { load, store, gear, owns, effect, type Gear } from '../progress';
import { onAction } from '../input/actions';
import { backdrop, text } from '../ui';

const dinos = dinoData as Dino[], cards = cardData as Card[];
const TYPE = { rock: 'CRUSH', paper: 'SWEEP', scissors: 'SLASH' };
const COLOR = { rock: 0x9b2d20, paper: 0x1f5f99, scissors: 0x2f7a35 };
const art = (name: string) => `card_${name.toLowerCase().replace(' ', '_')}`;
const save = (id: string, g: Gear) => { const p = load(); p.gear[id] = g; store(p); };

export class CardsScene extends Phaser.Scene {
  private open = ''; private info = ''; private acts: (() => void)[] = []; private focus = 0;
  constructor() { super('cards'); }
  preload() {
    dinos.forEach(d => this.load.image(`card_${d.id}`, `assets/card_${d.id}.png`));
    cards.forEach(c => this.load.image(art(c.name), `assets/${art(c.name)}.png`));
  }
  create() {
    this.open = ''; this.info = 'TAP A CARD'; this.focus = 0;
    const off = onAction(a => {
      if (a === 'back') this.back();
      else if (a === 'confirm') this.acts[this.focus]?.();
      else if (this.acts.length) this.focus = (this.focus + (a === 'next' ? 1 : this.acts.length - 1)) % this.acts.length;
      this.draw();
    });
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    this.draw();
  }
  private back() { if (this.open) { this.open = ''; this.focus = 0; } else this.scene.start('menu'); }
  private button(x: number, y: number, w: number, h: number, label: string, act: () => void, color = 0x3a0a12) {
    const i = this.acts.push(act) - 1, on = i === this.focus;
    this.add.rectangle(x, y, w, h, color).setStrokeStyle(on ? 4 : 2, on ? 0xff9a2e : 0x23050a)
      .setInteractive({ useHandCursor: true }).on('pointerup', () => { this.focus = i; act(); this.draw(); });
    text(this, x, y, label);
  }
  private draw() {
    this.children.removeAll(true);
    this.acts = [];
    const { width: w, height: h } = this.scale.gameSize;
    backdrop(this);
    if (h > w) { text(this, w / 2, h / 2, 'TURN YOUR PHONE\nSIDEWAYS'); return; }
    this.button(46, 30, 60, 22, 'BACK', () => this.back());
    if (this.open) this.drawDino(w / 2); else this.drawList(w / 2);
  }
  private drawList(mid: number) {
    const seen = load().seen;
    text(this, mid, 30, 'CARD CATALOG', 16, '#ff9a2e');
    const tile = (x: number, y: number, key: string, id: string, label: string, detail: string, pick?: () => void) => {
      const mine = owns(id), known = mine || seen.includes(id);
      this.button(x, y, 50, 70, known ? label : '?', () => {
        if (mine && pick) pick();
        else this.info = known ? `${detail}${mine ? '' : ' - NOT OWNED'}` : 'NOT YET FOUND';
      }, mine ? 0x7a2f8f : 0x2a1030);
      if (known && this.textures.exists(key)) this.add.image(x, y, key).setDisplaySize(46, 64);
    };
    dinos.forEach((d, i) => tile(mid + (i - 3) * 56, 88, `card_${d.id}`, d.id, d.name.slice(0, 3).toUpperCase(),
      `${d.name} - ${d.element} - HP ${d.hp}`.toUpperCase(), () => { this.open = d.id; this.focus = 0; }));
    cards.forEach((c, i) => tile(mid + (i - 2.5) * 56, 168, art(c.name), c.id, c.name.toUpperCase().replace(' ', '\n'),
      `${c.name} - ${TYPE[c.sign]} - ${effect(c)}`.toUpperCase()));
    text(this, mid, 226, this.info);
  }
  private drawDino(mid: number) {
    const d = dinos.find(x => x.id === this.open)!, g = gear(d.id), f = fighter(d, g.points);
    text(this, mid, 30, d.name.toUpperCase(), 16, '#ff9a2e');
    this.add.rectangle(mid - 170, 134, 92, 128, 0x7a2f8f).setStrokeStyle(3, 0xf7c35f);
    if (this.textures.exists(`card_${d.id}`)) this.add.image(mid - 170, 134, `card_${d.id}`).setDisplaySize(92, 128);
    else text(this, mid - 170, 134, `${d.element.toUpperCase()}\n\nHP ${f.maxHp}`);
    text(this, mid + 50, 58, `STAT POINTS: ${3 - spent(g.points)}`);
    (['rock', 'paper', 'scissors', 'hp'] as const).forEach((k, i) => this.button(mid + (i % 2 ? 120 : -20), i < 2 ? 84 : 118, 130, 28,
      k === 'hp' ? `HP ${f.maxHp} +` : `${TYPE[k]} ${f.power[k]} +`,
      () => { if (spent(g.points) < 3) save(d.id, { ...g, points: { ...g.points, [k]: g.points[k] + 1 } }); }));
    this.button(mid + 50, 152, 130, 24, 'RESET', () => save(d.id, { ...g, points: noPoints() }));
    text(this, mid + 50, 180, 'TAP A MOVE TO SWAP');
    SIGNS.forEach((s, i) => {
      const options = cards.filter(c => c.sign === s && owns(c.id)), cur = cards.find(c => c.id === g.moves[i])!;
      this.button(mid - 50 + i * 100, 218, 94, 40, `${cur.name.toUpperCase()}\n${effect(cur)}`, () => {
        const next = options[(options.indexOf(cur) + 1) % options.length];
        save(d.id, { ...g, moves: g.moves.map((m, n) => n === i ? next.id : m) });
      }, COLOR[s]);
    });
  }
}
