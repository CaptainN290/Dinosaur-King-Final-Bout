import Phaser from 'phaser';
import dinoData from '../../../data/dinosaurs.json';
import cardData from '../../../data/cards.json';
import { SIGNS, fighter, playTurn, aiPick, noPoints, spent, type Dino, type Card, type Fighter, type Sign } from '../../shared/battle';
import { loadSave, call, type Save } from '../api';
import { load, store, gear, owns, effect } from '../progress';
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
  preload() { dinos.forEach(d => this.load.image(d.id, `assets/${d.id}.png`)); this.load.image('card_holder', 'assets/card_holder.png'); [...dinos.map(d => d.id), ...cards.map(c => c.name.toLowerCase().replace(' ', '_'))].forEach(k => this.load.image(`card_${k}`, `assets/card_${k}.png`)); }
  private story?: Story;
  init(d: { story?: Story }) {
    this.story = d.story; this.you = undefined; this.focus = -1;
    if (d.story) { this.dino = 'daspletosaurus'; this.rival = d.story.foe; }
    else if (!this.owned().includes(this.dino)) this.dino = 'chomp';
  }
  private owned() { return dinos.map(d => d.id).filter(owns); }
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
    if (this.save && !this.you && !this.story && this.owned().includes(this.save.dino)) { this.dino = this.save.dino; }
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
    const d = dinos.find(x => x.id === this.dino)!, f = fighter(d, gear(d.id).points);
    text(this, mid, 158, `HP ${f.maxHp}\nCRUSH ${f.power.rock}  SWEEP ${f.power.paper}  SLASH ${f.power.scissors}\n\nSET POINTS AND MOVES IN CARDS`);
    this.button(mid - 176, 225, 80, 28, 'BACK', () => this.leave());
    this.button(mid + 94, 225, 236, 28, 'DUEL!', () => this.start(), 0xc4501a);
  }
  private start() {
    this.points = gear(this.dino).points;
    const p = load(); p.seen = [...new Set([...p.seen, this.rival])]; store(p);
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
    // Your hand sits inside the holder, which stays visible around the cards.
    const beats: Record<Sign, Sign> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const colors = { rock: 0x9b2d20, paper: 0x1f5f99, scissors: 0x2f7a35 };
    this.special(44, foe);
    this.special(w - 44, you, you.energy >= 3 ? () => { this.armed = !this.armed; } : undefined);
    const x0 = w - 106;
    if (this.textures.exists('card_holder')) this.add.image(x0, 204, 'card_holder').setDisplaySize(200, 106);
    else {
      this.add.rectangle(x0, 204, 200, 106, 0x2b3a42).setStrokeStyle(4, 0x9fb3bd);
      this.add.rectangle(x0, 246, 184, 8, 0x9fb3bd);
      [-92, 92].forEach(dx => [160, 240].forEach(y => this.add.rectangle(x0 + dx, y, 6, 6, 0xf7c35f)));
    }
    this.mine().forEach((c, i) => {
      const s = c.sign, x = x0 + (i - 1) * 58, y = 196, key = `card_${c.name.toLowerCase().replace(' ', '_')}`;
      this.add.rectangle(x, y, 58, 79, 0x101820);
      this.button(x, y, 54, 75, '', () => this.turn(s), colors[s]);
      text(this, x, y - 27, c.name.toUpperCase().replace(' ', '\n'));
      text(this, x, y - 8, String(you.power[s]), 16);
      text(this, x, y + 9, effect(c));
      text(this, x, y + 26, `BEATS\n${moveName(beats[s])}`);
      if (this.textures.exists(key)) this.add.image(x, y, key).setDisplaySize(54, 75);
    });
  }
  private mine() { return gear(this.you!.dino.id).moves.map(id => cards.find(c => c.id === id)!); }
  private special(x: number, f: Fighter, act?: () => void) {
    const fx = f.dino.special, on = !!act && this.armed;
    if (act) this.button(x, 110, 72, 80, '', act, on ? 0xc4501a : 0x4a1a6b);
    else this.add.rectangle(x, 110, 72, 80, 0x2a1030).setStrokeStyle(2, 0x23050a);
    text(this, x, 79, 'SPECIAL', 8, '#ff9a2e');
    text(this, x, 99, fx.name.toUpperCase().replace(' ', '\n'));
    text(this, x, 123, [fx.bonus && `+${fx.bonus} DMG`, fx.heal && `HEAL ${fx.heal}`, fx.drain && 'DRAIN'].filter(Boolean).join('\n'));
    text(this, x, 142, f.energy < 3 ? `${f.energy}/3` : on ? 'ARMED' : 'READY');
  }
  private fallen: string[] = []; private sel = 0; private spin = 0;
  private bench() {
    const team = this.story ? dinos.map(d => d.id).filter(id => id === 'daspletosaurus' || load().unlocked.includes(id)) : this.owned();
    return team.filter(id => !this.fallen.includes(id));
  }
  private picking() { return !!this.you && !!this.foe && !this.you.hp && this.foe.hp > 0 && this.bench().length > 0; }
  private send(id: string) {
    this.you = fighter(dinos.find(d => d.id === id)!, gear(id).points);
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
        : `${d.name.toUpperCase().replace('SAURUS', '-\nSAURUS')}\n\nHP ${fighter(d, gear(d.id).points).maxHp}\n${d.element.toUpperCase()}`, o ? 16 : 8));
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
    this.log = playTurn(you, foe, { sign, special: this.armed }, aiPick(foe), this.mine(), cards.slice(0, 3));
    this.cameras.main.shake(150, 0.008);
    this.armed = false;
    if (!you.hp) this.fallen.push(you.dino.id);
    if ((!foe.hp || (!you.hp && !this.bench().length)) && this.save) call('POST', '/api/result', { won: you.hp > 0 }).catch(() => {});
  }
}
