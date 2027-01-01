import { wipeTo } from '../transitions';
import Phaser from 'phaser';
import { SIGNS, fighter, spent, budget, level, XP_PER_LEVEL, MAX_LEVEL, noPoints, type Card } from '../../shared/battle';
import { load, store, gear, owns, fits, effect, type Gear } from '../progress';
import { onAction } from '../input/actions';
import { backdrop, text, slant } from '../ui';

import { dinos, cards } from '../data';
const TYPE = { rock: 'CRUSH', paper: 'SWEEP', scissors: 'SLASH' };
const COLOR = { rock: 0xb5561a, paper: 0x1f5f99, scissors: 0x2f7a35 };
const art = (name: string) => `card_${name.toLowerCase().replace(/ /g, '_')}`;
const save = (id: string, g: Gear) => { const p = load(); p.gear[id] = g; store(p); };

export class CardsScene extends Phaser.Scene {
  private open = ''; private tab = 0; private sel = ''; private fresh = true; private bump = ''; private ids: string[] = []; private acts: (() => void)[] = []; private focus = 0;
  private scroll = 0; private max = 0; private downY = 0; private from = 0; private dragged = false;
  private list?: Phaser.GameObjects.Container; private tileY: number[] = []; private note = '';
  constructor() { super('cards'); }
  preload() {
    dinos.forEach(d => this.load.image(d.id, `assets/${d.id}.png`));
    this.load.image('bg_card_detail', 'assets/bg_card_detail.png');
    dinos.forEach(d => this.load.image(`card_${d.id}`, `assets/card_${d.id}.png`));
    cards.forEach(c => this.load.image(art(c.name), `assets/${art(c.name)}.png`));
  }
  create() {
    this.open = ''; this.tab = 0; this.sel = ''; this.fresh = true; this.bump = ''; this.focus = 0; this.scroll = 0; this.note = '';
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.downY = p.y; this.from = this.scroll; this.dragged = false; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || this.open) return;
      if (Math.abs(p.y - this.downY) > 6) this.dragged = true;
      if (this.dragged) this.scrollTo(this.from + this.downY - p.y);
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _x: number, dy: number) => { if (!this.open) this.scrollTo(this.scroll + dy / 4); });
    const off = onAction(a => {
      if (a === 'back') this.back();
      else if (a === 'confirm') this.acts[this.focus]?.();
      else if (this.acts.length) this.focus = (this.focus + (a === 'next' ? 1 : this.acts.length - 1)) % this.acts.length;
      const y = this.tileY[this.focus];
      if (!this.open && (a === 'next' || a === 'prev')) {
        this.sel = this.ids[this.focus] ?? this.sel;
        if (y !== undefined) this.scroll = Phaser.Math.Clamp(this.scroll, y - 219, y - 101);
      }
      this.draw();
    });
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    this.draw();
  }
  private back() { if (this.open) { this.open = ''; this.focus = 0; this.fresh = true; } else wipeTo(this, 'menu'); }
  private button(x: number, y: number, w: number, h: number, label: string, act: () => void, color = 0x111111): [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Text] {
    const i = this.acts.push(act) - 1, on = i === this.focus;
    this.add.rectangle(x, y, w, h, color).setStrokeStyle(on ? 4 : 2, on ? 0xf5820a : 0x000000)
      .setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.dragged) return; this.focus = i; act(); this.draw(); });
    return [this.children.list[this.children.list.length - 1] as Phaser.GameObjects.Rectangle, text(this, x, y, label)];
  }
  private draw() {
    this.tweens.killAll();
    this.children.removeAll(true);
    this.acts = []; this.tileY = [];
    const { width: w, height: h } = this.scale.gameSize;
    backdrop(this);
    if (h > w) { text(this, w / 2, h / 2, 'TURN YOUR PHONE\nSIDEWAYS'); return; }
    if (this.open) { this.drawDino(w / 2); this.button(46 + Math.max(0, Math.min(44, (this.scale.width - 480) / 2)), 24, 64, 24, 'BACK', () => this.back()); }
    else this.drawList(w, h);
  }
  private scrollTo(v: number) {
    this.scroll = Phaser.Math.Clamp(v, 0, this.max);
    this.list?.setY(-this.scroll);
  }
  private drawList(w: number, h: number) {
    const edge = Math.max(0, Math.min(44, (w - 480) / 2)), seen = load().seen, list = this.add.container(0, 0);
    this.list = list;
    const mineFirst = <T extends { id: string }>(a: T[]) => [...a].sort((x, y) => Number(owns(y.id)) - Number(owns(x.id)));
    const items = this.tab === 0
      ? mineFirst(dinos).map(d => ({ id: d.id, key: `card_${d.id}`, open: true, label: d.name.replace('T. ', '').slice(0, 3).toUpperCase(), name: d.name, info: `${d.element}  LV ${level(load().xp[d.id])}  HP ${fighter(d, gear(d.id).points).maxHp}` }))
      : mineFirst(cards).map(c => ({ id: c.id, key: art(c.name), open: false, label: (c.short ?? c.name).toUpperCase(), name: c.name, info: `${TYPE[c.sign]}  ${effect(c)}` }));
    if (!items.some(i => i.id === this.sel)) this.sel = items[0].id;
    this.ids = items.map(i => i.id);
    const known = (id: string) => owns(id) || seen.includes(id);
    const pick = (it: typeof items[number]) => {
      if (it.open && owns(it.id)) { this.open = it.id; this.focus = 0; this.note = ''; this.bump = ''; }
    };
    items.forEach((it, i) => {
      const x = edge + 48 + (i % 4) * 68, y = 106 + Math.floor(i / 4) * 98, on = it.id === this.sel;
      this.tileY.push(y);
      const n = this.children.list.length;
      this.add.rectangle(0, 0, 62, 86, on ? 0xf5820a : 0x000000);
      this.button(0, 0, 56, 80, known(it.id) ? it.label : '?', () => { if (this.sel === it.id) pick(it); else { this.sel = it.id; this.bump = it.id; } }, owns(it.id) ? 0x7a2f8f : 0x2a1030);
      if (known(it.id) && this.textures.exists(it.key)) this.add.image(0, 0, it.key).setDisplaySize(56, 80).setAlpha(owns(it.id) ? 1 : 0.45);
      const tile = this.add.container(x, y, this.children.list.slice(n)).setAngle(on ? -5 : 0).setScale(on ? 1.08 : 1);
      list.add(tile);
      if (this.fresh) { tile.setAlpha(0); this.tweens.add({ targets: tile, alpha: 1, y: { from: y + 24, to: y }, delay: i * 35, duration: 220, ease: 'Cubic.easeOut' }); }
      else if (on && this.bump === it.id) this.tweens.add({ targets: tile, scale: { from: 1.25, to: 1.08 }, duration: 180, ease: 'Back.easeOut' });
    });
    this.max = Math.max(0, 106 + Math.floor((items.length - 1) / 4) * 98 + 50 - h);
    this.scrollTo(this.scroll);
    // Preview of the selected card.
    const it = items.find(i => i.id === this.sel)!, left = edge + 290, pw = Math.min(220, w - edge - left - 6), px = left + (w - edge - left) / 2;
    slant(this, px + 4, 160, pw, 208, 0xf5820a); slant(this, px, 156, pw, 208, 0x000000, 0.95);
    const big = known(it.id) && this.textures.exists(it.key) ? this.add.image(px, 118, it.key).setDisplaySize(82, 114) : this.add.rectangle(px, 118, 82, 114, 0x2a1030);
    if (this.bump === it.id || this.fresh) { const sx = big.scaleX; this.tweens.add({ targets: big, scaleX: { from: 0, to: sx }, angle: { from: -14, to: 0 }, duration: 240, ease: 'Back.easeOut' }); }
    text(this, px, 190, known(it.id) ? it.name.toUpperCase() : '???', 11);
    text(this, px, 210, known(it.id) ? it.info.toUpperCase() : 'NOT YET FOUND', 8, '#ffa52b');
    this.bump = ''; this.fresh = false;
    // Header covers tiles scrolled past it and blocks their taps.
    this.add.rectangle(w / 2, 26, w, 52, 0x000000).setInteractive();
    this.add.rectangle(w / 2, 53, w, 3, 0xf5820a);
    ['DINOSAURS', 'MOVES'].forEach((label, t) => this.button(edge + 148 + t * 100, 26, 94, 28, label, () => {
      if (this.tab !== t) { this.tab = t; this.scroll = 0; this.sel = ''; this.fresh = true; this.focus = 0; }
    }, this.tab === t ? 0xd95f00 : 0x111111));
    text(this, px, 26, 'CARD CATALOG', 13, '#ffa52b');
    this.button(edge + 46, 26, 64, 28, 'BACK', () => this.back());
    if (!owns(it.id)) { if (known(it.id)) text(this, px, 240, 'NOT OWNED', 8); }
    else if (it.open) this.button(px, 242, 110, 28, 'CUSTOMISE', () => pick(it), 0xd95f00);
  }
  private drawDino(mid: number) {
    const xp = load().xp[this.open] ?? 0;
    const d = dinos.find(x => x.id === this.open)!, g = gear(d.id), f = fighter(d, g.points);
    const { width: w, height: h } = this.scale.gameSize;
    if (this.textures.exists('bg_card_detail')) this.add.image(mid, h / 2, 'bg_card_detail').setDisplaySize(w, h);
    else this.add.rectangle(mid, h / 2, w, h, 0x14343b);
    const edge = Math.max(0, Math.min(44, (w - 480) / 2)), ax = edge + 78, cx = Math.max(mid + 60, edge + 320);
    slant(this, ax, 142, 130, 180, 0xf5820a, 1, 16); slant(this, ax - 4, 138, 130, 180, 0x000000, 0.9, 16);
    slant(this, mid, 26, 230, 30, 0xd95f00); text(this, mid, 26, d.name.toUpperCase(), 16);
    if (this.textures.exists(d.id)) {
      const pic = this.add.image(ax, 138, d.id);
      pic.setScale(Math.min(124 / pic.width, 168 / pic.height));
      this.tweens.add({ targets: pic, x: { from: ax - 60, to: ax }, alpha: { from: this.bump ? 1 : 0, to: 1 }, duration: this.bump ? 0 : 320, ease: 'Cubic.easeOut' });
    }
    slant(this, ax, 244, 130, 26, 0x000000); text(this, ax, 244, `${d.element.toUpperCase()}  -  LV ${level(xp)}`);
    const free = budget(xp) - spent(g.points);
    text(this, cx - 70, 58, 'STAT POINTS', 9);
    text(this, cx - 2, 58, `${free} / ${budget(xp)}`, 12, '#ffd23f');
    (['rock', 'paper', 'scissors', 'hp'] as const).forEach((k, i) => {
      const y = 83 + i * 29, value = k === 'hp' ? f.maxHp : f.power[k];
      const [box, label] = this.button(cx, y, 250, 26, '', () => { if (free > 0) { this.bump = k; save(d.id, { ...g, points: { ...g.points, [k]: g.points[k] + 1 } }); } });
      label.setText(k === 'hp' ? 'HP' : TYPE[k]).setX(cx - 90);
      const fill = this.add.rectangle(cx - 55, y, Math.min(140, value * (k === 'hp' ? 3.2 : 9)), 10, k === 'hp' ? 0x5fd13a : COLOR[k]).setOrigin(0, 0.5);
      text(this, cx + 96, y, `${value}`, 12); text(this, cx + 115, y, free ? '+' : '', 14, '#ffa52b');
      if (this.bump === k) {
        this.tweens.add({ targets: fill, scaleX: { from: 0.5, to: 1 }, duration: 300, ease: 'Back.easeOut' });
        const plus = text(this, cx + 96, y - 6, '+1', 14, '#ffd23f');
        this.tweens.add({ targets: plus, y: y - 28, alpha: 0, duration: 600, onComplete: () => plus.destroy() });
        this.tweens.add({ targets: box, scaleY: { from: 1.25, to: 1 }, duration: 200 });
      }
    });
    this.button(cx + 90, 58, 70, 22, 'RESET', () => save(d.id, { ...g, points: noPoints() }));
    text(this, cx, 197, this.note || 'TAP A MOVE TO SWAP', 8, '#ffa52b');
    SIGNS.forEach((s, i) => {
      const options = cards.filter(c => c.sign === s && owns(c.id) && fits(c.id, d.id)), cur = cards.find(c => c.id === g.moves[i])!;
      const [box, label] = this.button(cx + (i - 1) * 86, 232, 80, 46, `${(cur.short ?? cur.name).toUpperCase()}\n${effect(cur)}`, () => {
        if (options.length < 2) { this.note = `NO OTHER ${TYPE[s]} CARDS YET`; return; }
        this.note = ''; this.bump = s + 'card';
        const next = options[(options.indexOf(cur) + 1) % options.length];
        save(d.id, { ...g, moves: g.moves.map((m, n) => n === i ? next.id : m) });
      }, COLOR[s]);
      if (this.bump === s + 'card') this.tweens.add({ targets: [box, label], scaleX: { from: 0, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    });
    this.bump = 'shown'; // so a spent +1 never replays
    this.add.rectangle(ax - 55, 263, 110, 5, 0x333333).setOrigin(0, 0.5);
    this.add.rectangle(ax - 55, 263, 110 * (level(xp) === MAX_LEVEL ? 1 : (xp % XP_PER_LEVEL) / XP_PER_LEVEL), 5, 0xffd23f).setOrigin(0, 0.5);
  }
}
