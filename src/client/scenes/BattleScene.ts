import { wipeTo } from '../transitions';
import Phaser from 'phaser';
import { SIGNS, fighter, playTurn, aiPick, noPoints, spent, type Dino, type Card, type Fighter, type Sign } from '../../shared/battle';
import { dinos, cards, fields } from '../data';
import { load, store, gear, owns, effect } from '../progress';
import { onAction } from '../input/actions';
import { backdrop, text, scenery, slant } from '../ui';

type Story = { foe: string; rival: string; hp?: number; part: number; field?: string };
const moveName = (s: Sign) => ({ rock: 'CRUSH', paper: 'SWEEP', scissors: 'SLASH' })[s];
const GLOW: Record<string, number> = { fire: 0xff5a1f, water: 0x3fb6ff, grass: 0x6ad13a, lightning: 0xffe14d, earth: 0xc7914f, wind: 0xc78bff };

export class BattleScene extends Phaser.Scene {
  private dino = 'daspletosaurus'; private rival = 'saichania'; private points = noPoints();
  private you?: Fighter; private foe?: Fighter; private armed = false; private log = '';
  private acts: (() => void)[] = []; private focus = -1;
  constructor() { super('battle'); }
  preload() { dinos.forEach(d => this.load.image(d.id, `assets/${d.id}.png`)); this.load.image('card_holder', 'assets/card_holder.png'); fields.forEach(f => this.load.image(`bg_${f.id}`, `assets/bg_${f.id}.png`)); [...dinos.map(d => d.id), ...cards.map(c => c.name.toLowerCase().replace(/ /g, '_'))].forEach(k => this.load.image(`card_${k}`, `assets/card_${k}.png`)); }
  private story?: Story; private field = 'excavation'; private deal = false; private sprites: Phaser.GameObjects.Container[] = [];
  private fx?: { you: number; foe: number }; private slash = false; private edge = 0; private demo = false;
  init(d: { story?: Story; demo?: boolean }) {
    this.demo = !!d.demo;
    this.story = d.story; this.you = undefined; this.focus = -1;
    if (d.story) { this.dino = 'daspletosaurus'; this.rival = d.story.foe; this.field = d.story.field ?? this.field; }
    else if (!this.owned().includes(this.dino)) this.dino = 'daspletosaurus';
  }
  private owned() { return dinos.map(d => d.id).filter(owns); }
  private cycle(y: number, list: string[], cur: string, set: (id: string) => void, name = (id: string) => dinos.find(d => d.id === id)!.name) {
    this.button(this.scale.width / 2, y, 240, 26, list.length > 1 ? `< ${name(cur)} >` : name(cur), () => set(list[(list.indexOf(cur) + 1) % list.length]));
  }
  create() {
    if (this.demo) { this.dino = 'daspletosaurus'; this.rival = 'saichania'; this.start(); this.slash = false; }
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
    
  }
  private button(x: number, y: number, w: number, h: number, label: string, act: () => void, color = 0x111111) {
    const i = this.acts.push(act) - 1;
    this.add.rectangle(x, y, w, h, color).setStrokeStyle(i === this.focus ? 4 : 2, i === this.focus ? 0xf5820a : 0x000000)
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
    this.animate();
    this.swoop();
  }
  private drawSetup(mid: number) {
    text(this, mid, 28, `YOUR DINOSAUR - ${load().wins}W ${load().losses}L`, 8, '#ffa52b');
    this.cycle(52, this.story ? [...new Set(['daspletosaurus', ...this.owned()])] : this.owned(), this.dino, v => { this.dino = v; });
    text(this, mid, 82, this.story ? this.story.rival.toUpperCase() : 'RIVAL', 8, '#ffa52b');
    this.cycle(106, this.story ? [this.rival] : dinos.filter(d => d.enemy && !d.later).map(d => d.id), this.rival, v => { this.rival = v; });
    this.cycle(132, this.story ? [this.field] : fields.map(f => f.id), this.field, v => { this.field = v; }, id => {
      const f = fields.find(x => x.id === id)!;
      return (f.boost ? `${f.name} - ${f.boost} +1` : f.name).toUpperCase();
    });
    const d = dinos.find(x => x.id === this.dino)!, f = fighter(d, gear(d.id).points);
    text(this, mid, 180, `HP ${f.maxHp}\nCRUSH ${f.power.rock}  SWEEP ${f.power.paper}  SLASH ${f.power.scissors}\n\nSET POINTS AND MOVES IN CARDS`);
    this.button(mid - 176, 225, 80, 28, 'BACK', () => this.leave());
    this.button(mid + 94, 225, 236, 28, 'DUEL!', () => this.start(), 0xc4501a);
  }
  private start() {
    this.points = gear(this.dino).points;
    const p = load(); p.seen = [...new Set([...p.seen, this.rival])]; store(p);
    this.you = fighter(dinos.find(d => d.id === this.dino)!, this.points);
    this.foe = fighter(dinos.find(d => d.id === this.rival)!);
    if (this.story?.hp) this.foe.hp = this.foe.maxHp = this.story.hp;
    this.fallen = []; this.stowed = false; this.sel = 0; this.deal = this.slash = true; this.log = 'Pick a card'; this.armed = false; this.focus = -1;
  }
  private card(x: number, y: number, f: Fighter, color: number) {
    this.add.rectangle(x, y, 62, 86, color).setStrokeStyle(3, 0xf7c35f);
    if (this.textures.exists(f.dino.id)) this.add.image(x, y - 8, f.dino.id).setDisplaySize(54, 54);
    else { this.add.rectangle(x, y - 8, 54, 54, 0x000000); text(this, x, y - 8, f.dino.name.replace('T. ', '').slice(0, 3).toUpperCase(), 16); }
    text(this, x, y + 33, f.dino.element.slice(0, 5).toUpperCase());
    if (this.textures.exists(`card_${f.dino.id}`)) this.add.image(x, y, `card_${f.dino.id}`).setDisplaySize(62, 86);
  }
  private status(y: number, f: Fighter, dmg = 0) {
    const x = 66 + this.edge, now = f.hp / f.maxHp;
    slant(this, x + 4, y + 20, 124, 50, 0xf5820a);
    slant(this, x, y + 18, 124, 50, 0x000000, 0.92);
    text(this, x, y + 1, f.dino.name.length > 15 ? f.dino.name.replace('saurus', '.') : f.dino.name);
    this.add.rectangle(x, y + 16, 104, 9, 0x444444);
    const bar = this.add.rectangle(x - 50, y + 16, 100, 6, now > 0.5 ? 0x5fd13a : now > 0.25 ? 0xffd23f : 0xf5820a).setOrigin(0, 0.5);
    bar.scaleX = Math.max(0, Math.min(1, (f.hp + dmg) / f.maxHp));
    this.tweens.add({ targets: bar, scaleX: now, delay: 300, duration: 550, ease: 'Cubic.easeOut' });
    text(this, x - 24, y + 31, `HP ${f.hp}/${f.maxHp}`);
    [0, 1, 2].forEach(i => this.add.rectangle(x + 16 + i * 16, y + 31, 7, 7, i < f.energy ? 0xffd23f : 0x333333).setAngle(45).setStrokeStyle(1, 0xffffff));
  }
  private drawFight(you: Fighter, foe: Fighter, w: number, h: number) {
    const mid = w / 2, edge = this.edge = Math.max(0, Math.min(44, (w - 480) / 2)), R = w - edge; // clear of notches
    scenery(this, fields.find(f => f.id === this.field)!, w, h);
    // Duel mat: a slanted stand under each dinosaur.
    for (const y of [50, 172]) slant(this, mid, y, 84, 90, 0x000000, 0.55, 12);
    this.sprites = [this.wrap(() => this.card(mid, 172, you, 0xb5651d)), this.wrap(() => this.card(mid, 50, foe, 0x7a2f8f))];
    this.status(14, foe, this.fx?.foe);
    this.status(215, you, this.fx?.you);
    for (let i = 0; i < 3; i++) {
      this.add.rectangle(R - 96 + i * 34, 30, 26, 36, 0xd95f00).setStrokeStyle(2, 0x000000).setAngle((i - 1) * 8);
      text(this, R - 96 + i * 34, 30, '?');
    }
    slant(this, mid, 108, 184, 28, 0x000000, 0.9);
    text(this, mid, 108, this.log, 7).setWordWrapWidth(170);
    if (this.picking()) { this.drawPicker(w, h); return; }
    if (!you.hp || !foe.hp) {
      this.add.rectangle(mid, h / 2, 300, 100, 0x000000, 0.95).setStrokeStyle(3, 0xf5820a);
      text(this, mid, h / 2 - 22, you.hp ? 'YOU WIN!' : 'YOU LOSE', 16);
      const s = this.story;
      if (s && you.hp) this.button(mid, h / 2 + 20, 180, 28, 'CONTINUE', () => wipeTo(this, 'story', { won: s.part }));
      else {
      this.button(mid - 72, h / 2 + 20, 128, 28, 'AGAIN', () => { this.you = undefined; this.focus = -1;  });
      this.button(mid + 72, h / 2 + 20, 128, 28, 'MENU', () => this.leave());
      }
      return;
    }
    // Your hand sits inside the holder, which stays visible around the cards.
    const beats: Record<Sign, Sign> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const colors = { rock: 0xb5561a, paper: 0x1f5f99, scissors: 0x2f7a35 };
    this.special(66 + edge, foe);
    this.special(66 + edge, you, you.energy >= 3 ? () => { this.armed = !this.armed; } : undefined, 188);
    // Your cards fan out from one point. Tapping the holder pulls them in and deals them back.
    const x0 = R - 110, hy = 236, pivot = 326, radius = 170;
    const holder = this.textures.exists('card_holder') ? this.add.image(x0, hy, 'card_holder').setDisplaySize(170, 85) : slant(this, x0, hy, 160, 50, 0x2b3a42);
    this.slot = { x: x0 - 45, y: hy - 4 };
    this.add.zone(x0, hy + 3, 170, 56).setInteractive({ useHandCursor: true }).on('pointerup', () => this.stow(holder));
    this.hint = text(this, x0, 196, 'TAP THE HOLDER', 8, '#ffa52b').setVisible(this.stowed);
    this.hand = this.mine().map((c, i) => {
      const s = c.sign, deg = (i - 1) * 19, a = deg * Math.PI / 180, key = `card_${c.name.toLowerCase().replace(/ /g, '_')}`;
      const index = this.acts.length, on = index === this.focus;
      const card = this.wrap(() => {
        this.add.rectangle(0, 0, 56, 76, on ? 0xf5820a : 0x000000);
        this.button(0, 0, 52, 72, '', () => { if (this.stowed) { this.stowed = false; this.deal = true; } else this.turn(s); }, colors[s]);
        text(this, 0, -25, (c.short ?? c.name).toUpperCase(), 7);
        text(this, 0, -4, String(you.power[s]), 16);
        text(this, 0, 14, effect(c), 7);
        text(this, -5, 28, 'BEATS', 7);
        this.add.rectangle(17, 28, 7, 7, colors[beats[s]]).setStrokeStyle(1, 0xffffff);
        if (this.textures.exists(key)) this.add.image(0, 0, key).setDisplaySize(52, 72);
      });
      const lift = on ? 9 : 0;
      const k = { c: card, a: deg, x: x0 + Math.sin(a) * (radius + lift), y: pivot - Math.cos(a) * (radius + lift) };
      card.setPosition(k.x, k.y).setAngle(deg);
      const raise = (d: number) => { if (!this.stowed) this.tweens.add({ targets: card, x: k.x + Math.sin(a) * d, y: k.y - Math.cos(a) * d, duration: 120, ease: 'Back.easeOut' }); };
      (card.list[1] as Phaser.GameObjects.Rectangle).on('pointerover', () => raise(9)).on('pointerout', () => raise(0));
      if (this.stowed) card.setVisible(false);
      return k;
    });
    if (this.deal) {
      this.deal = false;
      this.hand.forEach((k, i) => { k.c.setPosition(this.slot.x, this.slot.y).setScale(0.05); this.fly(k, i); });
    }
  }
  private stowed = false; private slot = { x: 0, y: 0 }; private hint?: Phaser.GameObjects.Text;
  private hand: { c: Phaser.GameObjects.Container; x: number; y: number; a: number }[] = [];
  private stow(holder: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics) {
    this.stowed = !this.stowed;
    this.hint?.setVisible(this.stowed);
    this.hand.forEach((k, i) => this.fly(k, i));
    const ring = this.add.circle(this.slot.x, this.slot.y, 14).setStrokeStyle(3, 0xffa52b);
    this.tweens.add({ targets: ring, scale: this.stowed ? { from: 3, to: 0.3 } : { from: 0.3, to: 3 }, alpha: { from: 1, to: 0 }, delay: this.stowed ? 150 : 0, duration: 350, onComplete: () => ring.destroy() });
    this.tweens.add({ targets: holder, y: holder.y + 4, duration: 90, yoyo: true, delay: this.stowed ? 280 : 0 });
  }
  private fly(k: BattleScene['hand'][number], i: number) {
    this.tweens.killTweensOf(k.c);
    if (this.stowed) this.tweens.add({ targets: k.c, x: this.slot.x, y: this.slot.y, angle: k.a - 170, scale: 0.05, delay: i * 70, duration: 300, ease: 'Back.easeIn', onComplete: () => k.c.setVisible(false) });
    else {
      k.c.setVisible(true);
      this.tweens.add({ targets: k.c, x: k.x, y: k.y, angle: k.a, scale: 1, delay: i * 70, duration: 320, ease: 'Back.easeOut' });
    }
  }
  private swoop() {
    if (!this.slash || !this.you) return;
    this.slash = false;
    const { width: w, height: h } = this.scale.gameSize;
    const block = this.add.zone(w / 2, h / 2, w, h).setInteractive();
    const t = text(this, -220, h / 2, 'DINO SLASH!', 32, '#ffa52b');
    this.tweens.chain({ targets: t, onComplete: () => { t.destroy(); block.destroy(); },
      tweens: [{ x: w / 2, duration: 280, ease: 'Back.out' }, { x: w + 220, delay: 550, duration: 250, ease: 'Back.in' }] });
  }
  private wrap(draw: () => void) {
    const n = this.children.list.length;
    draw();
    return this.add.container(0, 0, this.children.list.slice(n));
  }
  // Attackers lunge, the hit card bursts in the attacker's element and shows the damage.
  private animate() {
    const fx = this.fx; this.fx = undefined;
    if (!fx || !this.you || !this.foe) return;
    const mid = this.scale.width / 2, [mine, theirs] = this.sprites;
    const hit = (lunger: Phaser.GameObjects.Container, dy: number, y: number, dmg: number, color: number) => {
      if (dmg <= 0) return;
      this.tweens.add({ targets: lunger, y: dy, duration: 110, yoyo: true });
      const t = text(this, mid, y, `-${dmg}`, 24, '#ffd23f');
      this.tweens.add({ targets: t, y: y - 30, alpha: 0, delay: 300, duration: 700, onComplete: () => t.destroy() });
      for (let i = 0; i < 12; i++) {
        const p = this.add.rectangle(mid, y, 6, 6, color), a = i * Math.PI / 6;
        this.tweens.add({ targets: p, x: mid + Math.cos(a) * 60, y: y + Math.sin(a) * 60, alpha: 0, delay: 100, duration: 450, onComplete: () => p.destroy() });
      }
    };
    hit(mine, -40, 50, fx.foe, GLOW[this.you.dino.element]);
    hit(theirs, 40, 172, fx.you, GLOW[this.foe.dino.element]);
  }
  private mine() { return gear(this.you!.dino.id).moves.map(id => cards.find(c => c.id === id)!); }
  private special(x: number, f: Fighter, act?: () => void, y = 80) {
    const fx = f.dino.special, on = !!act && this.armed, fill = on ? 0xc4501a : 0x111111;
    if (act) this.button(x, y, 128, 34, '', act, fill);
    else this.add.rectangle(x, y, 128, 34, fill, 0.9);
    this.add.rectangle(x - 62, y, 5, 34, f.energy >= 3 ? 0xffd23f : 0xf5820a);
    text(this, x, y - 8, fx.name.toUpperCase(), 8, '#ffa52b');
    const what = [fx.bonus && `+${fx.bonus} DMG`, fx.heal && `HEAL ${fx.heal}`, fx.drain && 'DRAIN'].filter(Boolean).join(' ');
    text(this, x, y + 8, `${what}  ${f.energy < 3 ? `${f.energy}/3` : on ? 'ARMED' : 'READY'}`, 7);
  }
  private fallen: string[] = []; private sel = 0; private spin = 0;
  private bench() {
    const team = this.story ? dinos.map(d => d.id).filter(id => id === 'daspletosaurus' || load().unlocked.includes(id)) : this.owned();
    return team.filter(id => !this.fallen.includes(id));
  }
  private picking() { return !!this.you && !!this.foe && !this.you.hp && this.foe.hp > 0 && this.bench().length > 0; }
  private send(id: string) {
    this.you = fighter(dinos.find(d => d.id === id)!, gear(id).points);
    this.sel = 0; this.spin = 0; this.stowed = false; this.dialIn = true; this.focus = -1; this.deal = this.slash = true; this.armed = false; this.log = `Go, ${this.you.dino.name}!`;
  }
  // A dial: cards sit on a wheel below the screen, each tilted along its spoke.
  private dialIn = true;
  private drawPicker(w: number, h: number) {
    const list = this.bench(), n = list.length, mid = w / 2, cy = h / 2 + 172, radius = 170, step = 34;
    this.add.rectangle(mid, h / 2, w, h, 0x000000, 0.88).setInteractive();
    const wheel = this.add.graphics({ x: mid, y: cy }).lineStyle(34, 0xf5820a, 0.9).strokeCircle(0, 0, radius).lineStyle(3, 0xffffff).strokeCircle(0, 0, radius + 24);
    wheel.fillStyle(0xffffff);
    for (let i = 0; i < 36; i++) {
      const a = i * Math.PI / 18, at = (r: number, d: number) => [Math.cos(a + d) * r, Math.sin(a + d) * r] as const;
      wheel.fillTriangle(...at(radius + 24, -0.035), ...at(radius + 36, 0), ...at(radius + 24, 0.035));
    }
    slant(this, mid, 28, 210, 34, 0xf5820a).setAngle(-4);
    text(this, mid, 28, 'PICK A DINO!', 18).setAngle(-4);
    const offset = (i: number) => { const o = (i - this.sel + n) % n; return o > n / 2 ? o - n : o; };
    const dial = list.map((id, i) => ({ id, i, o: offset(i) })).sort((a, b) => Math.abs(b.o) - Math.abs(a.o)).map(({ id, i, o }) => {
      const art = this.textures.exists(`card_${id}`), d = dinos.find(x => x.id === id)!;
      const edge = this.add.rectangle(0, 0, 92, 126, o ? 0xffffff : 0xf5820a);
      const face = art ? this.add.image(0, 0, `card_${id}`).setDisplaySize(86, 120) : this.add.rectangle(0, 0, 86, 120, 0x3d3d3d);
      const c = this.add.container(0, 0, [edge, face]);
      if (!art) c.add(text(this, 0, 0, d.name.replace('T. ', '').slice(0, 3).toUpperCase(), 16));
      face.setInteractive({ useHandCursor: true }).on('pointerup', () => {
        if (o) { this.sel = i; this.spin = o; } else this.send(id);
        this.draw();
      });
      return { c, o };
    });
    const turn = { t: this.dialIn ? 3 : this.spin };
    const place = () => {
      wheel.setAngle(turn.t * step);
      dial.forEach(({ c, o }) => {
        const deg = (o + turn.t) * step, a = deg * Math.PI / 180;
        c.setPosition(mid + Math.sin(a) * radius, cy - Math.cos(a) * radius).setAngle(deg)
          .setScale(1.1 - Math.min(Math.abs(o + turn.t), 1) * 0.35).setVisible(Math.abs(deg) < 110);
      });
    };
    place();
    this.tweens.add({ targets: turn, t: 0, duration: this.dialIn ? 750 : 300, ease: this.dialIn ? 'Cubic.easeOut' : 'Back.easeOut', onUpdate: place, onComplete: place });
    const d = dinos.find(x => x.id === list[this.sel])!;
    slant(this, mid, h / 2 + 100, 270, 34, 0x000000).setAlpha(0.95);
    text(this, mid, h / 2 + 93, `${d.name.toUpperCase()}  HP ${fighter(d, gear(d.id).points).maxHp}  ${d.element.toUpperCase()}`);
    text(this, mid, h / 2 + 109, 'TAP THE TOP CARD TO SEND IT OUT', 7, '#ffa52b');
    this.dialIn = false; this.spin = 0;
  }
  private leave() {
    this.focus = -1;
    wipeTo(this, 'menu');
  }
  private turn(sign: Sign) {
    const you = this.you!, foe = this.foe!;
    const before = [you.hp, foe.hp];
    this.log = playTurn(you, foe, { sign, special: this.armed }, aiPick(foe), this.mine(), cards.filter(c => c.starter), fields.find(f => f.id === this.field)!.boost);
    this.fx = { you: before[0] - you.hp, foe: before[1] - foe.hp };
    this.cameras.main.shake(150, 0.008);
    this.armed = false;
    if (!you.hp) this.fallen.push(you.dino.id);
    if (!foe.hp || (!you.hp && !this.bench().length)) { const p = load(); if (you.hp > 0) p.wins++; else p.losses++;
      if (this.story && you.hp > 0) p.done = Math.max(p.done, this.story.part + 1); // saved the moment you win
      store(p); }
  }
}
