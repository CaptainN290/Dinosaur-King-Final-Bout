import { wipeTo } from '../transitions';
import Phaser from 'phaser';
import { SIGNS, fighter, spent, noPoints, type Card } from '../../shared/battle';
import { load, store, gear, owns, fits, effect, type Gear } from '../progress';
import { onAction } from '../input/actions';
import { backdrop, text } from '../ui';

import { dinos, cards } from '../data';
const TYPE = { rock: 'CRUSH', paper: 'SWEEP', scissors: 'SLASH' };
const COLOR = { rock: 0x9b2d20, paper: 0x1f5f99, scissors: 0x2f7a35 };
const art = (name: string) => `card_${name.toLowerCase().replace(/ /g, '_')}`;
const save = (id: string, g: Gear) => { const p = load(); p.gear[id] = g; store(p); };

export class CardsScene extends Phaser.Scene {
  private open = ''; private info = ''; private acts: (() => void)[] = []; private focus = 0;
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
    this.open = ''; this.info = 'TAP A CARD'; this.focus = 0; this.scroll = 0; this.note = '';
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
      if (!this.open && a !== 'back' && y !== undefined) this.scroll = Phaser.Math.Clamp(this.scroll, y - 180, y - 92);
      this.draw();
    });
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    this.draw();
  }
  private back() { if (this.open) { this.open = ''; this.focus = 0; } else wipeTo(this, 'menu'); }
  private button(x: number, y: number, w: number, h: number, label: string, act: () => void, color = 0x111111) {
    const i = this.acts.push(act) - 1, on = i === this.focus;
    this.add.rectangle(x, y, w, h, color).setStrokeStyle(on ? 4 : 2, on ? 0xe0002a : 0x000000)
      .setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.dragged) return; this.focus = i; act(); this.draw(); });
    return [this.children.list[this.children.list.length - 1] as Phaser.GameObjects.Rectangle, text(this, x, y, label)];
  }
  private draw() {
    this.children.removeAll(true);
    this.acts = []; this.tileY = [];
    const { width: w, height: h } = this.scale.gameSize;
    backdrop(this);
    if (h > w) { text(this, w / 2, h / 2, 'TURN YOUR PHONE\nSIDEWAYS'); return; }
    if (this.open) { this.drawDino(w / 2); this.button(46 + Math.max(0, (this.scale.width - 500) / 2), 30, 60, 22, 'BACK', () => this.back()); }
    else this.drawList(w, h);
  }
  private scrollTo(v: number) {
    this.scroll = Phaser.Math.Clamp(v, 0, this.max);
    this.list?.setY(-this.scroll);
  }
  private drawList(w: number, h: number) {
    const mid = w / 2, seen = load().seen, list = this.add.container(0, 0);
    this.list = list;
    let top = 58;
    const section = (title: string, items: { id: string; key: string; label: string; detail: string; open?: boolean }[]) => {
      list.add(text(this, mid, top, title, 8, '#ff4562'));
      items.forEach((it, i) => {
        const x = mid + (i % 7 - 3) * 58, y = top + 46 + Math.floor(i / 7) * 80;
        const mine = owns(it.id), known = mine || seen.includes(it.id);
        this.tileY.push(y);
        list.add(this.button(x, y, 50, 70, known ? it.label : '?', () => {
          if (mine && it.open) { this.open = it.id; this.focus = 0; this.note = ''; }
          else this.info = known ? `${it.detail}${mine ? '' : ' - NOT OWNED'}` : 'NOT YET FOUND';
        }, mine ? 0x7a2f8f : 0x2a1030));
        if (known && this.textures.exists(it.key)) list.add(this.add.image(x, y, it.key).setDisplaySize(46, 64));
      });
      top += Math.ceil(items.length / 7) * 80 + 20;
    };
    // Owned cards come first.
    const mineFirst = <T extends { id: string }>(a: T[]) => [...a].sort((x, y) => Number(owns(y.id)) - Number(owns(x.id)));
    section('DINOSAURS', mineFirst(dinos).map(d => ({ id: d.id, key: `card_${d.id}`, open: true,
      label: d.name.replace('T. ', '').slice(0, 3).toUpperCase(), detail: `${d.name} - ${d.element} - HP ${d.hp}`.toUpperCase() })));
    section('MOVES', mineFirst(cards).map(c => ({ id: c.id, key: art(c.name), label: (c.short ?? c.name).toUpperCase(),
      detail: `${c.name} - ${TYPE[c.sign]} - ${effect(c)}`.toUpperCase() })));
    this.max = Math.max(0, top - (h - 52));
    this.scrollTo(this.scroll);
    // Header and footer cover tiles scrolled past them and block their taps.
    [24, h - 24].forEach(y => this.add.rectangle(mid, y, w, 48, 0xb80022).setInteractive());
    backdrop(this, false);
    text(this, mid, 30, 'CARD CATALOG', 16, '#ff4562');
    this.button(46 + Math.max(0, (this.scale.width - 500) / 2), 30, 60, 22, 'BACK', () => this.back());
    text(this, mid, h - 30, this.info);
  }
  private drawDino(mid: number) {
    const d = dinos.find(x => x.id === this.open)!, g = gear(d.id), f = fighter(d, g.points);
    const { width: w, height: h } = this.scale.gameSize;
    if (this.textures.exists('bg_card_detail')) this.add.image(mid, h / 2, 'bg_card_detail').setDisplaySize(w, h);
    else this.add.rectangle(mid, h / 2, w, h, 0x14343b);
    backdrop(this, false);
    text(this, mid, 30, d.name.toUpperCase(), 16, '#ff4562');
    if (this.textures.exists(d.id)) {
      const art = this.add.image(mid - 170, 128, d.id);
      art.setScale(Math.min(128 / art.width, 160 / art.height));
    } else text(this, mid - 170, 128, 'FULL BODY\nART');
    text(this, mid - 170, 222, `${d.element.toUpperCase()}\nHP ${f.maxHp}`);
    text(this, mid + 50, 58, `STAT POINTS: ${3 - spent(g.points)}`);
    (['rock', 'paper', 'scissors', 'hp'] as const).forEach((k, i) => this.button(mid + (i % 2 ? 120 : -20), i < 2 ? 84 : 118, 130, 28,
      k === 'hp' ? `HP ${f.maxHp} +` : `${TYPE[k]} ${f.power[k]} +`,
      () => { if (spent(g.points) < 3) save(d.id, { ...g, points: { ...g.points, [k]: g.points[k] + 1 } }); }));
    this.button(mid + 50, 152, 130, 24, 'RESET', () => save(d.id, { ...g, points: noPoints() }));
    text(this, mid + 50, 180, this.note || 'TAP A MOVE TO SWAP');
    SIGNS.forEach((s, i) => {
      const options = cards.filter(c => c.sign === s && owns(c.id) && fits(c.id, d.id)), cur = cards.find(c => c.id === g.moves[i])!;
      this.button(mid - 50 + i * 100, 218, 94, 40, `${(cur.short ?? cur.name).toUpperCase()}\n${effect(cur)}`, () => {
        if (options.length < 2) { this.note = `NO OTHER ${TYPE[s]} CARDS YET`; return; }
        this.note = '';
        const next = options[(options.indexOf(cur) + 1) % options.length];
        save(d.id, { ...g, moves: g.moves.map((m, n) => n === i ? next.id : m) });
      }, COLOR[s]);
    });
  }
}
