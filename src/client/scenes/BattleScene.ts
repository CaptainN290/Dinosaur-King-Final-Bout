import Phaser from 'phaser';
import dinoData from '../../../data/dinosaurs.json';
import cardData from '../../../data/cards.json';
import { SIGNS, fighter, playTurn, aiPick, noPoints, spent, type Dino, type Card, type Fighter, type Sign } from '../../shared/battle';
import { loadSave, call, type Save } from '../api';
import { load } from '../progress';
import { onAction } from '../input/actions';
import { backdrop, text } from '../ui';

const dinos = dinoData as Dino[], cards = cardData as Card[];
type Story = { foe: string; rival: string; hp?: number; part: number };
const moveName = (s: Sign) => cards.find(c => c.sign === s)!.name.toUpperCase();

export class BattleScene extends Phaser.Scene {
  private dino = 'chomp'; private rival = 'tyrannosaurus'; private points = noPoints();
  private you?: Fighter; private foe?: Fighter; private armed = false; private log = '';
  private save: Save | null = null; private acts: (() => void)[] = []; private focus = -1;
  constructor() { super('battle'); }
  preload() { dinos.forEach(d => this.load.image(d.id, `assets/${d.id}.png`)); this.load.image('card_holder', 'assets/card_holder.png'); [...dinos.map(d => d.id), ...cards.map(c => c.name.toLowerCase())].forEach(k => this.load.image(`card_${k}`, `assets/card_${k}.png`)); }
  private story?: Story;
  init(d: { story?: Story }) {
    this.story = d.story; this.you = undefined; this.focus = -1;
    if (d.story) { this.dino = 'daspletosaurus'; this.rival = d.story.foe; }
    else if (!this.owned().includes(this.dino)) this.dino = 'chomp';
  }
  private owned() { return ['chomp', 'ace', 'paris', ...load().unlocked]; }
  private cycle(y: number, list: string[], cur: string, set: (id: string) => void) {
    this.button(this.scale.width / 2, y, 240, 26, `< ${dinos.find(d => d.id === cur)!.name} >`, () => set(list[(list.indexOf(cur) + 1) % list.length]));
  }
  create() {
    const off = onAction(a => {
      if (this.picking()) {
        const list = this.bench();
        if (a === 'confirm') this.send(list[this.sel]);
        else if (a === 'next' || a === 'prev') { this.spin = a === 'next' ? 1 : -1; this.sel = (this.sel + this.spin + list.length) % list.length; }
        this.draw(); return;
      }
      if (a === 'back') { this.leave(); return; }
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
    if (this.save && !this.you && !this.story && this.owned().includes(this.save.dino)) { this.dino = this.save.dino; this.points = this.save.points; }
    this.draw();
  }
  private button(x: number, y: number, w: number, h: number, label: string, act: () => void, color = 0x3a0a12) {
    const i = this.acts.push(act) - 1;
    this.add.rectangle(x, y, w, h, color).setStrokeStyle(i === this.focus ? 4 : 2, i === this.focus ? 0xff9a2e : 0x23050a)
      .setInteractive({ useHandCursor: true }).on('pointerup', () => { act(); this.draw(); });
    text(this, x, y, label);
  }
  private draw() {
    this.tweens.killAll();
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
    this.cycle(52, this.story ? [this.dino] : this.owned(), this.dino, v => { this.dino = v; });
    text(this, mid, 82, this.story ? this.story.rival.toUpperCase() : 'RIVAL', 8, '#ff9a2e');
    this.cycle(106, this.story ? [this.rival] : dinos.filter(d => d.enemy).map(d => d.id), this.rival, v => { this.rival = v; });
    text(this, mid, 140, `STAT POINTS ${'*'.repeat(3 - spent(this.points)) || '0'}`, 8, '#ff9a2e');
    const base = fighter(dinos.find(d => d.id === this.dino)!, this.points);
    (['rock', 'paper', 'scissors', 'hp'] as const).forEach((k, i) => this.button(mid + (i - 1.5) * 112, 171, 104, 38,
      k === 'hp' ? `HP\n${base.maxHp} +` : `${moveName(k)}\n${base.power[k]} +`,
      () => { if (spent(this.points) < 3) this.points = { ...this.points, [k]: this.points[k] + 1 }; }));
    this.button(mid - 176, 225, 80, 28, 'BACK', () => this.leave());
    this.button(mid - 80, 225, 96, 28, 'RESET', () => { this.points = noPoints(); });
    this.button(mid + 94, 225, 236, 28, 'DUEL!', () => this.start(), 0xc4501a);
  }
  private start() {
    if (this.save) call('PUT', '/api/save', { dino: this.dino, points: this.points }).catch(() => {});
    this.you = fighter(dinos.find(d => d.id === this.dino)!, this.points);
    this.foe = fighter(dinos.find(d => d.id === this.rival)!);
    if (this.story?.hp) this.foe.hp = this.foe.maxHp = this.story.hp;
    this.fallen = []; this.sel = 0; this.log = 'Pick a card'; this.armed = false; this.focus = -1;
  }
  private card(x: number, y: number, f: Fighter, color: number) {
    this.add.rectangle(x, y, 62, 86, color).setStrokeStyle(3, 0xf7c35f);
    if (this.textures.exists(f.dino.id)) this.add.image(x, y - 8, f.dino.id).setDisplaySize(54, 54);
    else { this.add.rectangle(x, y - 8, 54, 54, 0x23050a); text(this, x, y - 8, f.dino.name.slice(0, 3).toUpperCase(), 16); }
    text(this, x, y + 33, f.dino.element.slice(0, 5).toUpperCase());
    if (this.textures.exists(`card_${f.dino.id}`)) this.add.image(x, y, `card_${f.dino.id}`).setDisplaySize(62, 86);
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
    this.add.rectangle(mid, 118, 256, 24, 0x23050a, 0.9);
    text(this, mid, 118, this.log).setWordWrapWidth(250);
    if (this.picking()) { this.drawPicker(w, h); return; }
    if (!you.hp || !foe.hp) {
      this.add.rectangle(mid, h / 2, 300, 100, 0x23050a, 0.95).setStrokeStyle(3, 0xf07d18);
      text(this, mid, h / 2 - 22, you.hp ? 'YOU WIN!' : 'YOU LOSE', 16);
      const s = this.story;
      if (s && you.hp) this.button(mid, h / 2 + 20, 180, 28, 'CONTINUE', () => { this.you = undefined; this.scene.start('story', { won: s.part }); });
      else {
      this.button(mid - 72, h / 2 + 20, 128, 28, 'AGAIN', () => { this.you = undefined; this.focus = -1; this.refresh(); });
      this.button(mid + 72, h / 2 + 20, 128, 28, 'MENU', () => this.leave());
      }
      return;
    }
    // Your hand.
    const beats: Record<Sign, Sign> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const colors = { rock: 0x9b2d20, paper: 0x1f5f99, scissors: 0x2f7a35 };
    const bonus = { rock: '+2 DMG', paper: 'HEAL 2', scissors: '+1 EN' };
    this.special(44, foe);
    this.special(w - 44, you, you.energy >= 3 ? () => { this.armed = !this.armed; } : undefined);
    if (this.textures.exists('card_holder')) this.add.image(w - 106, 208, 'card_holder').setDisplaySize(204, 100);
    else this.add.rectangle(w - 106, 210, 204, 92, 0x2b3a42).setStrokeStyle(3, 0x9fb3bd);
    SIGNS.forEach((s, i) => {
      const x = w - 170 + i * 64, y = 208;
      this.button(x, y, 62, 87, '', () => this.turn(s), colors[s]);
      text(this, x, y - 34, moveName(s));
      text(this, x, y - 12, String(you.power[s]), 16);
      text(this, x, y + 12, bonus[s]);
      text(this, x, y + 28, `BEATS\n${moveName(beats[s])}`);
      const art = `card_${moveName(s).toLowerCase()}`;
      if (this.textures.exists(art)) this.add.image(x, y, art).setDisplaySize(62, 87);
    });
    if (!this.textures.exists('card_holder')) this.add.rectangle(w - 106, 252, 204, 8, 0x9fb3bd);
  }
  private special(x: number, f: Fighter, act?: () => void) {
    const fx = f.dino.special, on = !!act && this.armed;
    if (act) this.button(x, 118, 72, 88, '', act, on ? 0xc4501a : 0x4a1a6b);
    else this.add.rectangle(x, 118, 72, 88, 0x2a1030).setStrokeStyle(2, 0x23050a);
    text(this, x, 82, 'SPECIAL', 8, '#ff9a2e');
    text(this, x, 106, fx.name.toUpperCase().replace(' ', '\n'));
    text(this, x, 134, [fx.bonus && `+${fx.bonus} DMG`, fx.heal && `HEAL ${fx.heal}`, fx.drain && 'DRAIN'].filter(Boolean).join('\n'));
    text(this, x, 153, f.energy < 3 ? `${f.energy}/3` : on ? 'ARMED' : 'READY');
  }
  private fallen: string[] = []; private sel = 0; private spin = 0;
  private bench() {
    const team = this.story ? [...new Set(['daspletosaurus', ...load().unlocked])] : this.owned();
    return team.filter(id => !this.fallen.includes(id));
  }
  private picking() { return !!this.you && !!this.foe && !this.you.hp && this.foe.hp > 0 && this.bench().length > 0; }
  private send(id: string) {
    this.you = fighter(dinos.find(d => d.id === id)!, this.points);
    this.sel = 0; this.spin = 0; this.focus = -1; this.armed = false; this.log = `Go, ${this.you.dino.name}!`;
  }
  // Ring of cards: the selected one sits big at the top, the rest curve down to each side.
  private drawPicker(w: number, h: number) {
    const list = this.bench(), n = list.length, mid = w / 2;
    this.add.rectangle(mid, h / 2, w, h, 0x161616, 0.85).setInteractive();
    text(this, mid, 32, 'PICK A DINO!', 16, '#ffffff');
    const slot = (o: number) => {
      const a = Math.min(Math.abs(o), 2);
      return { x: mid + Math.sign(o) * [0, 100, 178][a], y: [112, 162, 190][a], k: a ? 0.72 : 1 };
    };
    list.forEach((id, i) => {
      let o = (i - this.sel + n) % n;
      if (o > n / 2) o -= n;
      if (Math.abs(o) > 2) return;
      const d = dinos.find(x => x.id === id)!, to = slot(o), from = Math.abs(o + this.spin) > 2 ? to : slot(o + this.spin);
      const cw = 86 * to.k, ch = 120 * to.k, art = this.textures.exists(`card_${id}`);
      const face = art ? this.add.image(0, 0, `card_${id}`).setDisplaySize(cw, ch) : this.add.rectangle(0, 0, cw, ch, 0x3d3d3d);
      const c = this.add.container(from.x, from.y, [face]).setScale(from.k / to.k);
      if (!o) c.add(this.add.rectangle(0, 0, cw + 4, ch + 4).setStrokeStyle(3, 0xff9a2e));
      if (!art) c.add(text(this, 0, 0, o ? d.name.slice(0, 3).toUpperCase()
        : `${d.name.toUpperCase().replace('SAURUS', '-\nSAURUS')}\n\nHP ${fighter(d, this.points).maxHp}\n${d.element.toUpperCase()}`, o ? 16 : 8));
      face.setInteractive({ useHandCursor: true }).on('pointerup', () => {
        if (o) { this.sel = i; this.spin = o; } else this.send(id);
        this.draw();
      });
      this.tweens.add({ targets: c, x: to.x, y: to.y, scale: 1, duration: 200 });
    });
    this.spin = 0;
  }
  private leave() {
    this.you = undefined; this.focus = -1;
    this.scene.start('menu');
  }
  private turn(sign: Sign) {
    const you = this.you!, foe = this.foe!;
    this.log = playTurn(you, foe, { sign, special: this.armed }, aiPick(foe), cards);
    this.cameras.main.shake(150, 0.008);
    this.armed = false;
    if (!you.hp) this.fallen.push(you.dino.id);
    if ((!foe.hp || (!you.hp && !this.bench().length)) && this.save) call('POST', '/api/result', { won: you.hp > 0 }).catch(() => {});
  }
}
