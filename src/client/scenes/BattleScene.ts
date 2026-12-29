import Phaser from 'phaser';
import dinoData from '../../../data/dinosaurs.json';
import cardData from '../../../data/cards.json';
import { SIGNS, fighter, playTurn, aiPick, noPoints, spent, type Dino, type Card, type Fighter, type Sign } from '../../shared/battle';
import { loadSave, call, type Save } from '../api';
import { onAction } from '../input/actions';
import { backdrop, text } from '../ui';

const dinos = dinoData as Dino[], cards = cardData as Card[];
const moveName = (s: Sign) => cards.find(c => c.sign === s)!.name.toUpperCase();

export class BattleScene extends Phaser.Scene {
  private dino = 'chomp'; private rival = 'tyrannosaurus'; private points = noPoints();
  private you?: Fighter; private foe?: Fighter; private armed = false; private log = '';
  private save: Save | null = null; private acts: (() => void)[] = []; private focus = -1;
  constructor() { super('battle'); }
  preload() { dinos.forEach(d => this.load.image(d.id, `assets/${d.id}.png`)); }
  create() {
    const off = onAction(a => {
      const n = this.acts.length;
      if (!n) return;
      if (a === 'confirm') this.acts[this.focus]?.();
      else this.focus = (Math.max(this.focus, a === 'next' ? -1 : 0) + (a === 'next' ? 1 : n - 1)) % n;
      this.draw();
    });
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    this.draw();
    this.refresh();
  }
  private async refresh() {
    this.save = await loadSave();
    if (this.save && !this.you) { this.dino = this.save.dino; this.points = this.save.points; }
    this.draw();
  }
  private button(x: number, y: number, w: number, h: number, label: string, act: () => void, color = 0x3a0a12) {
    const i = this.acts.push(act) - 1;
    this.add.rectangle(x, y, w, h, color).setStrokeStyle(i === this.focus ? 4 : 2, i === this.focus ? 0xffffff : 0xf07d18)
      .setInteractive({ useHandCursor: true }).on('pointerup', () => { act(); this.draw(); });
    text(this, x, y, label);
  }
  private draw() {
    this.children.removeAll(true);
    this.acts = [];
    const { width: w, height: h } = this.scale.gameSize;
    backdrop(this);
    if (h > w) text(this, w / 2, h / 2, 'TURN YOUR PHONE\nSIDEWAYS', 8);
    else if (this.you && this.foe) this.drawFight(this.you, this.foe, w, h);
    else this.drawSetup(w / 2);
  }
  private drawSetup(mid: number) {
    text(this, mid, 28, 'YOUR DINOSAUR', 8, '#ff9a2e');
    dinos.filter(d => !d.enemy).forEach((d, i) => this.button(mid + (i - 1) * 130, 52, 120, 26, d.name, () => { this.dino = d.id; }, d.id === this.dino ? 0xc4501a : undefined));
    text(this, mid, 82, 'RIVAL', 8, '#ff9a2e');
    dinos.filter(d => d.enemy).forEach((d, i) => this.button(mid + (i - 1) * 130, 106, 120, 26, d.name, () => { this.rival = d.id; }, d.id === this.rival ? 0xc4501a : undefined));
    text(this, mid, 140, `STAT POINTS ${'*'.repeat(3 - spent(this.points)) || '0'}`, 8, '#ff9a2e');
    const base = fighter(dinos.find(d => d.id === this.dino)!, this.points);
    (['rock', 'paper', 'scissors', 'hp'] as const).forEach((k, i) => this.button(mid + (i - 1.5) * 112, 171, 104, 38,
      k === 'hp' ? `HP\n${base.maxHp} +` : `${moveName(k)}\n${base.power[k]} +`,
      () => { if (spent(this.points) < 3) this.points = { ...this.points, [k]: this.points[k] + 1 }; }));
    this.button(mid - 112, 225, 104, 28, 'RESET', () => { this.points = noPoints(); });
    this.button(mid + 56, 225, 216, 28, 'DUEL!', () => this.start(), 0xc4501a);
  }
  private start() {
    if (this.save) call('PUT', '/api/save', { dino: this.dino, points: this.points }).catch(() => {});
    this.you = fighter(dinos.find(d => d.id === this.dino)!, this.points);
    this.foe = fighter(dinos.find(d => d.id === this.rival)!);
    this.log = 'Pick a card'; this.armed = false; this.focus = -1;
  }
  private card(x: number, y: number, f: Fighter, color: number) {
    this.add.rectangle(x, y, 72, 86, color).setStrokeStyle(3, 0xf7c35f);
    if (this.textures.exists(f.dino.id)) this.add.image(x, y - 8, f.dino.id).setDisplaySize(62, 62);
    else { this.add.rectangle(x, y - 8, 62, 62, 0x23050a); text(this, x, y - 8, f.dino.name.slice(0, 3).toUpperCase(), 16); }
    text(this, x, y + 33, f.dino.element.slice(0, 5).toUpperCase());
  }
  private status(y: number, f: Fighter) {
    text(this, 66, y, f.dino.name);
    this.add.rectangle(16, y + 14, 100, 8, 0x23050a).setOrigin(0, 0.5);
    this.add.rectangle(16, y + 14, (100 * f.hp) / f.maxHp, 8, 0x5fd13a).setOrigin(0, 0.5);
    text(this, 66, y + 28, `HP ${f.hp}/${f.maxHp}`);
    [0, 1, 2].forEach(i => this.add.rectangle(46 + i * 20, y + 42, 14, 8, i < f.energy ? 0xffd23f : 0x23050a).setStrokeStyle(1, 0xf07d18));
  }
  private drawFight(you: Fighter, foe: Fighter, w: number, h: number) {
    const mid = w / 2;
    // Duel mat: card zones facing each other.
    for (const y of [62, 172]) for (const dx of y < 100 ? [-84, 0, 84] : [-84, 0]) this.add.rectangle(mid + dx, y, 76, 90).setStrokeStyle(1, 0xf07d18, 0.5);
    this.card(mid, 62, foe, 0x7a2f8f);
    this.card(mid, 172, you, 0xb5651d);
    this.status(24, foe);
    this.status(166, you);
    for (let i = 0; i < 3; i++) {
      this.add.rectangle(w - 108 + i * 36, 46, 30, 42, 0x6b1020).setStrokeStyle(2, 0xf07d18);
      text(this, w - 108 + i * 36, 46, '?');
    }
    this.add.rectangle(mid, 118, w, 20, 0x23050a, 0.85);
    text(this, mid, 118, this.log);
    if (!you.hp || !foe.hp) {
      this.add.rectangle(mid, h / 2, 300, 100, 0x23050a, 0.95).setStrokeStyle(3, 0xf07d18);
      text(this, mid, h / 2 - 22, you.hp ? 'YOU WIN!' : 'YOU LOSE', 16);
      this.button(mid - 72, h / 2 + 20, 128, 28, 'AGAIN', () => { this.you = undefined; this.focus = -1; this.refresh(); });
      this.button(mid + 72, h / 2 + 20, 128, 28, 'TITLE', () => { this.you = undefined; this.scene.start('title'); });
      return;
    }
    // Your hand.
    const beats: Record<Sign, Sign> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const colors = { rock: 0x9b2d20, paper: 0x1f5f99, scissors: 0x2f7a35 };
    const bonus = { rock: '+2 DMG', paper: 'HEAL 2', scissors: '+1 EN' };
    SIGNS.forEach((s, i) => {
      const x = w - 170 + i * 64, y = 208;
      this.button(x, y, 60, 90, '', () => this.turn(s), colors[s]);
      text(this, x, y - 34, moveName(s));
      text(this, x, y - 12, String(you.power[s]), 16);
      text(this, x, y + 12, bonus[s]);
      text(this, x, y + 32, `BEATS\n${moveName(beats[s])}`);
    });
    if (you.energy >= 3) this.button(72, 236, 132, 22, you.dino.special.name, () => { this.armed = !this.armed; }, this.armed ? 0xc4501a : undefined);
  }
  private turn(sign: Sign) {
    const you = this.you!, foe = this.foe!;
    this.log = playTurn(you, foe, { sign, special: this.armed }, aiPick(foe), cards);
    this.cameras.main.shake(150, 0.008);
    this.armed = false;
    if ((!you.hp || !foe.hp) && this.save) call('POST', '/api/result', { won: you.hp > 0 }).catch(() => {});
  }
}
