import Phaser from 'phaser';
import dinoData from '../../../data/dinosaurs.json';
import cardData from '../../../data/cards.json';
import { SIGNS, fighter, playTurn, aiPick, noPoints, spent, type Dino, type Card, type Fighter, type Sign } from '../../shared/battle';
import { loadSave, call, getCode, setCode, type Save } from '../api';
import { onAction } from '../input/actions';

const dinos = dinoData as Dino[], cards = cardData as Card[];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export class BattleScene extends Phaser.Scene {
  private dino = 'chomp'; private rival = 'tyrannosaurus'; private points = noPoints();
  private you?: Fighter; private foe?: Fighter; private armed = false; private log = '';
  private save: Save | null = null; private acts: (() => void)[] = []; private focus = -1;
  constructor() { super('battle'); }
  preload() { dinos.forEach(d => this.load.image(d.id, `assets/${d.id}.png`)); }
  create() {
    const off = onAction(a => {
      const n = this.acts.length;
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
  private text(x: number, y: number, s: string, size = 28) {
    this.add.text(x, y, s, { fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: `${size}px`, color: '#fff6d6',
      stroke: '#0b1b1e', strokeThickness: 5, align: 'center', wordWrap: { width: this.scale.width * 0.92 } }).setOrigin(0.5);
  }
  private button(x: number, y: number, w: number, label: string, act: () => void, on = false) {
    const i = this.acts.push(act) - 1;
    const h = Math.min(90, this.scale.height * 0.1);
    this.add.rectangle(x, y, w, h, on ? 0xd9542b : 0x3f7f4a)
      .setStrokeStyle(i === this.focus ? 10 : 5, i === this.focus ? 0xffffff : 0x0b1b1e)
      .setInteractive({ useHandCursor: true }).on('pointerup', () => { act(); this.draw(); });
    this.text(x, y, label);
  }
  private draw() {
    this.children.removeAll(true);
    this.acts = [];
    const { width: w, height: h } = this.scale.gameSize, mid = w / 2;
    this.add.rectangle(mid, h / 2, w, h, 0x1f5c5a);
    if (this.you && this.foe) this.drawFight(this.you, this.foe, w, h); else this.drawSetup(w, h);
  }
  private drawSetup(w: number, h: number) {
    const mid = w / 2;
    this.text(mid, h * 0.05, this.save ? `Your dinosaur. Wins ${this.save.wins}, losses ${this.save.losses}` : 'Your dinosaur (not saved yet)');
    dinos.filter(d => !d.enemy).forEach((d, i) => this.button(mid + (i - 1) * 230, h * 0.14, 215, d.name, () => { this.dino = d.id; }, d.id === this.dino));
    this.text(mid, h * 0.24, 'Your rival');
    dinos.filter(d => d.enemy).forEach((d, i) => this.button(mid + (i - 1) * 230, h * 0.33, 215, d.name, () => { this.rival = d.id; }, d.id === this.rival));
    this.text(mid, h * 0.43, `Stat points left: ${3 - spent(this.points)}`);
    const base = fighter(dinos.find(d => d.id === this.dino)!, this.points);
    (['rock', 'paper', 'scissors', 'hp'] as const).forEach((k, i) => this.button(mid + (i % 2 ? 170 : -170), h * (i < 2 ? 0.53 : 0.65), 320,
      `${cap(k)} ${k === 'hp' ? base.maxHp : base.power[k]}  +`, () => { if (spent(this.points) < 3) this.points = { ...this.points, [k]: this.points[k] + 1 }; }));
    this.button(mid - 170, h * 0.77, 320, 'Reset points', () => { this.points = noPoints(); });
    this.button(mid + 170, h * 0.77, 320, 'Save code', () => {
      const code = window.prompt('Copy your save code, or paste another to load it', getCode());
      if (code && code.trim() !== getCode()) { setCode(code.trim()); this.refresh(); }
    });
    this.button(mid, h * 0.9, 360, 'Fight!', () => this.start(), true);
  }
  private start() {
    if (this.save) call('PUT', '/api/save', { dino: this.dino, points: this.points }).catch(() => {});
    this.you = fighter(dinos.find(d => d.id === this.dino)!, this.points);
    this.foe = fighter(dinos.find(d => d.id === this.rival)!);
    this.log = 'Choose your sign'; this.armed = false; this.focus = -1;
  }
  private drawFight(you: Fighter, foe: Fighter, w: number, h: number) {
    const size = Math.min(w * 0.4, h * 0.38, 384);
    [you, foe].forEach((f, i) => {
      const x = w * (i ? 0.73 : 0.27), y = h * 0.33;
      if (this.textures.exists(f.dino.id)) this.add.image(x, y, f.dino.id).setDisplaySize(size, size);
      else { this.add.rectangle(x, y, size, size, i ? 0x8a3b3b : 0x3f7f4a).setStrokeStyle(6, 0x0b1b1e); this.text(x, y, f.dino.name); }
      this.text(x, y + size / 2 + 45, `${f.dino.name}\nHP ${f.hp}/${f.maxHp}\nEnergy ${f.energy}/3`, 24);
    });
    this.text(w / 2, h * 0.68, this.log);
    if (!you.hp || !foe.hp) {
      this.text(w / 2, h * 0.77, you.hp ? 'You win!' : 'You lose', 48);
      this.button(w / 2, h * 0.9, 360, 'Play again', () => { this.you = undefined; this.focus = -1; this.refresh(); }, true);
      return;
    }
    SIGNS.forEach((s, i) => this.button(w / 2 + (i - 1) * 230, h * 0.8, 215, `${cap(s)} ${you.power[s]}`, () => this.turn(s)));
    if (you.energy >= 3) this.button(w / 2, h * 0.92, 420, `${you.dino.special.name}: ${this.armed ? 'armed' : 'tap to arm'}`, () => { this.armed = !this.armed; }, this.armed);
  }
  private turn(sign: Sign) {
    const you = this.you!, foe = this.foe!;
    this.log = playTurn(you, foe, { sign, special: this.armed }, aiPick(foe), cards);
    this.armed = false;
    if ((!you.hp || !foe.hp) && this.save) call('POST', '/api/result', { won: you.hp > 0 }).catch(() => {});
  }
}
