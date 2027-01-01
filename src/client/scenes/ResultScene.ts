import Phaser from 'phaser';
import { MAX_LEVEL, XP_PER_LEVEL, level } from '../../shared/battle';
import { chapters, dinos, cards } from '../data';
import { onAction } from '../input/actions';
import type { Gain } from '../progress';
import { text, slant } from '../ui';
import { wipeTo } from '../transitions';

export type Result = { won: boolean; gains: Gain[]; fresh: boolean; story?: { part: number } };
const parts = (chapters as { parts: { unlock?: string[] }[] }[]).flatMap(c => c.parts);

export class ResultScene extends Phaser.Scene {
  private result!: Result; private focus = 0; private buttons: [string, () => void][] = [];
  constructor() { super('result'); }
  init(d: Result) { this.result = d; this.focus = 0; }
  private rewards(): { key: string; name: string }[] {
    const { won, fresh, story } = this.result;
    if (!won || !fresh || !story) return [];
    return (parts[story.part].unlock ?? []).map(id => {
      const d = dinos.find(x => x.id === id), name = d?.name ?? cards.find(c => c.id === id)!.name;
      return { key: `card_${d ? id : name.toLowerCase().replace(/ /g, '_')}`, name };
    });
  }
  preload() { this.load.image('player', 'assets/player.png'); this.rewards().forEach(r => this.load.image(r.key, `assets/${r.key}.png`)); }
  create() {
    const { won, story } = this.result, part = story?.part ?? 0;
    const again: [string, () => void] = [story ? 'RETRY' : 'REMATCH', () => wipeTo(this, 'battle', story ? { story } : {})];
    const map: [string, () => void] = story ? ['LEVEL SELECT', () => wipeTo(this, 'story')] : ['MENU', () => wipeTo(this, 'menu')];
    const next: [string, () => void] = ['NEXT EPISODE', () => { this.registry.set('storyFocus', part + 1); wipeTo(this, 'story', { play: part + 1 }); }];
    this.buttons = !won || !story ? [again, map] : part + 1 < parts.length ? [next, map] : [map];
    const off = onAction(a => {
      if (a === 'confirm') this.buttons[this.focus][1]();
      else if (a === 'back') map[1]();
      else { this.focus = (this.focus + 1) % this.buttons.length; this.build(false); }
    });
    const resize = () => this.build(false);
    this.scale.on('resize', resize);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', resize); });
    this.build(true);
  }
  // Animations only play on arrival; later redraws show the finished screen.
  private build(intro: boolean) {
    this.tweens.killAll();
    this.children.removeAll(true);
    const { won, gains, story } = this.result, { width: w, height: h } = this.scale.gameSize, cx = (w + 170) / 2;
    const slide = (targets: object, props: object) => { if (intro) this.tweens.add({ targets, duration: 450, ease: 'Back.easeOut', ...props }); };
    this.add.rectangle(w / 2, h / 2, w, h, 0x000000);
    const slab = this.add.graphics().fillStyle(won ? 0xf5820a : 0x2c3e66).fillTriangle(0, 0, 210, 0, 130, h).fillTriangle(0, 0, 130, h, 0, h)
      .fillStyle(0xffffff, won ? 1 : 0.4).fillTriangle(220, 0, 232, 0, 152, h).fillTriangle(220, 0, 152, h, 140, h);
    slide(slab, { x: { from: -240, to: 0 }, ease: 'Cubic.easeOut' });
    // Rising sparks for a win, falling rain for a loss.
    for (let i = 0; i < 18; i++) {
      const x = (i * 89) % w, y = (i * 53) % h;
      const bit = this.add.rectangle(x, y, won ? 5 : 2, won ? 5 : 14, won ? 0xffd23f : 0x8899cc, 0.6).setAngle(won ? 45 : 15);
      this.tweens.add({ targets: bit, y: y + (won ? -60 : 90), alpha: 0, duration: 900 + (i % 5) * 220, repeat: -1 });
    }
    if (this.textures.exists('player')) {
      const me = this.add.image(86, h * 0.56, 'player');
      me.setScale(Math.min(150 / me.width, h * 0.84 / me.height));
      if (!won) me.setTint(0x7788aa).setAngle(5).setY(h * 0.6);
      slide(me, won ? { x: { from: -100, to: 86 } } : { y: { from: h * 0.4, to: h * 0.6 }, alpha: { from: 0, to: 1 }, duration: 1100, ease: 'Sine.easeOut' });
    }
    slant(this, cx, 32, 250, 46, won ? 0xf5820a : 0x2c3e66).setAngle(-5);
    const title = text(this, cx, 30, won ? 'VICTORY!' : 'DEFEAT', 32).setAngle(-5);
    slide(title, won ? { scale: { from: 3, to: 1 }, alpha: { from: 0, to: 1 } } : { y: { from: -40, to: 30 }, duration: 800, ease: 'Bounce.easeOut' });
    text(this, cx, 66, won ? (story ? 'EPISODE CLEAR - EXPERIENCE GAINED' : 'DUEL WON - EXPERIENCE GAINED') : 'STILL EARNED SOME EXPERIENCE', 8, '#ffa52b');
    gains.forEach((g, i) => {
      const y = 88 + i * 20, up = level(g.to) > level(g.from), frac = (xp: number) => level(xp) === MAX_LEVEL ? 1 : (xp % XP_PER_LEVEL) / XP_PER_LEVEL;
      text(this, cx - 140, y, dinos.find(d => d.id === g.id)!.name.replace('saurus', '.'), 8).setOrigin(0, 0.5);
      const lv = text(this, cx - 30, y, `LV ${level(intro ? g.from : g.to)}`, 8);
      this.add.rectangle(cx - 10, y, 100, 7, 0x333333).setOrigin(0, 0.5);
      const bar = this.add.rectangle(cx - 10, y, 100, 7, 0xffd23f).setOrigin(0, 0.5);
      bar.scaleX = frac(intro ? g.from : g.to);
      const note = text(this, cx + 118, y, !intro && up ? '+1 POINT' : '', 8, '#ffd23f');
      slide(bar, { scaleX: up ? 1 : frac(g.to), delay: 500 + i * 150, duration: 600, ease: 'Sine.easeInOut', onComplete: () => {
        if (!up) return;
        lv.setText(`LV ${level(g.to)}`); note.setText('+1 POINT');
        bar.scaleX = frac(g.to);
        this.tweens.add({ targets: note, scale: { from: 2.2, to: 1 }, duration: 300, ease: 'Back.easeOut' });
      } });
    });
    const below = Math.min(88 + gains.length * 20 + 30, h - 82), rewards = this.rewards();
    rewards.forEach((r, i) => {
      const x = cx + (i - (rewards.length - 1) / 2) * 52;
      const card = this.textures.exists(r.key) ? this.add.image(x, below, r.key).setDisplaySize(36, 50) : this.add.rectangle(x, below, 36, 50, 0xd95f00);
      const { scaleX, scaleY } = card;
      slide(card, { scaleX: { from: 0, to: scaleX }, scaleY: { from: 0, to: scaleY }, delay: 900 + i * 180 });
    });
    if (rewards.length) text(this, cx, below + 34, `NEW: ${rewards.map(r => r.name).join(', ')}`.toUpperCase(), 7);
    else text(this, cx, below, won ? 'NEW STAT POINTS ARE SPENT IN CARDS' : 'LEVEL UP, SPEND POINTS IN CARDS, TRY AGAIN', 7);
    this.buttons.forEach(([label, act], i) => {
      const x = cx + (i - (this.buttons.length - 1) / 2) * 140, on = i === this.focus;
      slant(this, x, h - 22, 128, 30, on ? 0xffffff : 0x222222);
      text(this, x, h - 22, label, 10, on ? '#000000' : '#ffffff').setStroke(on ? '#ffffff' : '#000000', 2);
      this.add.zone(x, h - 22, 132, 36).setInteractive({ useHandCursor: true }).on('pointerup', act);
    });
  }
}
