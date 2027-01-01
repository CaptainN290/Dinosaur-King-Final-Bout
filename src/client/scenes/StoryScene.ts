import { wipeTo } from '../transitions';
/// <reference types="vite/client" />
import Phaser from 'phaser';
import { onAction, type Action } from '../input/actions';
import { fields } from '../data';
import { backdrop, text, scenery } from '../ui';
import { chapters as story } from '../data';
import { load, store } from '../progress';

type Line = [string, string];
type Part = { name: string; place: string; art?: string; field: string; lines: Line[]; battle?: { foe: string; rival: string; hp?: number }; after?: Line[]; unlock?: string[] };
// Add a chapter by adding a JSON file in data/chapters.
const chapters = story as { title: string; parts: Part[] }[];
const parts = chapters.flatMap(c => c.parts);

const slug = (who: string) => who === '{name}' ? 'player' : who === '???' ? 'unknown'
  : who.replace(/\(.*\)/, '').trim().toLowerCase().replace(/[^a-z]+/g, '_');
const speakers = new Set(parts.flatMap(p => [...p.lines, ...(p.after ?? [])].map(l => l[0])).filter(Boolean));

export class StoryScene extends Phaser.Scene {
  private part = 0; private lines: Line[] | null = null; private i = 0; private focus = 0; private post = false; private won?: number;
  constructor() { super('story'); }
  init(d: { won?: number }) { this.won = d.won; }
  preload() { parts.forEach(p => p.art && this.load.image(p.art, `assets/${p.art}.png`));
    speakers.forEach(s => this.load.image(`icon_${slug(s)}`, `assets/icon_${slug(s)}.png`));
    this.load.image('dialogue_box', 'assets/dialogue_box.png');
    fields.forEach(f => this.load.image(`bg_${f.id}`, `assets/bg_${f.id}.png`));
  }
  create() {
    const p = load();
    this.lines = null; this.focus = Math.min(p.done, parts.length - 1);
    const off = onAction(a => this.act(a));
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    if (this.won !== undefined) this.talk(this.won, true); else this.draw();
  }
  private act(a: Action) {
    if (this.lines) {
      if (a === 'confirm') this.advance(); else if (a === 'back') { this.lines = null; this.draw(); }
    } else if (a === 'back') wipeTo(this, 'menu');
    else if (a === 'confirm') this.talk(this.focus, false);
    else {
      const max = Math.min(load().done, parts.length - 1);
      this.focus = (this.focus + (a === 'next' ? 1 : max)) % (max + 1);
      this.draw();
    }
  }
  private talk(part: number, post: boolean) {
    this.part = part; this.post = post; this.i = 0;
    this.lines = (post ? parts[part].after : parts[part].lines) ?? [];
    if (this.lines.length) this.draw(); else this.finish();
  }
  private advance() {
    if (++this.i < this.lines!.length) { this.draw(); return; }
    const b = parts[this.part].battle;
    if (!this.post && b) wipeTo(this, 'battle', { story: { ...b, part: this.part, field: parts[this.part].field } });
    else this.finish();
  }
  private finish() {
    const p = load();
    p.done = Math.max(p.done, this.part + 1);
    p.unlocked = [...new Set([...p.unlocked, ...(parts[this.part].unlock ?? [])])];
    store(p);
    this.lines = null; this.focus = Math.min(p.done, parts.length - 1); this.draw();
  }
  private draw() {
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize;
    backdrop(this);
    if (h > w) text(this, w / 2, h / 2, 'TURN YOUR PHONE\nSIDEWAYS');
    else if (this.lines) this.drawTalk(w, h);
    else this.drawMap(w);
  }
  private drawTalk(w: number, h: number) {
    const p = parts[this.part], [who, line] = this.lines![this.i], name = load().name;
    if (p.art && this.textures.exists(p.art)) this.add.image(w / 2, h / 2, p.art).setDisplaySize(480, 270);
    else {
      scenery(this, fields.find(f => f.id === p.field)!, w, h);
      text(this, w / 2, 80, p.place.toUpperCase(), 16, '#ff4562');
    }
    if (this.textures.exists('dialogue_box')) this.add.image(w / 2, 202, 'dialogue_box').setDisplaySize(460, 96);
    else this.add.rectangle(w / 2, 202, 460, 96, 0x000000, 0.94).setStrokeStyle(3, 0xe0002a);
    const cx = who ? w / 2 + 35 : w / 2;
    if (who) {
      const key = `icon_${slug(who)}`, x = w / 2 - 188;
      this.add.rectangle(x, 202, 68, 68, 0xb80022).setStrokeStyle(3, 0xf7c35f);
      if (this.textures.exists(key)) this.add.image(x, 202, key).setDisplaySize(64, 64);
      else text(this, x, 202, (who === '{name}' ? name : who.replace(/^Dr\. /, '')).slice(0, 3).toUpperCase(), 16);
    }
    text(this, cx, 168, who.replace('{name}', name).toUpperCase(), 8, '#ff4562');
    text(this, cx, 208, line.replaceAll('{name}', name)).setWordWrapWidth(360);
    this.add.zone(w / 2, h / 2, w, h).setInteractive().on('pointerup', () => this.advance());
  }
  private drawMap(w: number) {
    const done = load().done;
    let start = 0, c = 0;
    while (c < chapters.length - 1 && this.focus >= start + chapters[c].parts.length) start += chapters[c++].parts.length;
    const list = chapters[c].parts, gap = (w - 80) / Math.max(1, list.length - 1), edge = Math.max(0, (w - 500) / 2);
    const g = this.add.graphics().lineStyle(4, 0xe0002a);
    const tab = (x: number, label: string, act?: () => void) => {
      const box = this.add.rectangle(x, 30, 76, 24, act ? 0x111111 : 0x2a1030).setStrokeStyle(2, 0x000000);
      if (act) box.setInteractive({ useHandCursor: true }).on('pointerup', act);
      text(this, x, 30, label);
    };
    // Each chapter has its own map screen.
    text(this, w / 2, 30, `CHAPTER ${c + 1}`, 16, '#ff4562');
    text(this, w / 2, 52, chapters[c].title.toUpperCase());
    tab(46 + edge, c ? `< CH ${c}` : 'MENU', () => { if (c) { this.focus = start - 1; this.draw(); } else wipeTo(this, 'menu'); });
    const after = start + list.length;
    if (c + 1 < chapters.length) tab(w - 46 - edge, done >= after ? `CH ${c + 2} >` : 'LOCKED', done >= after ? () => { this.focus = after; this.draw(); } : undefined);
    list.forEach((p, n) => {
      const i = start + n, x = 40 + n * gap, y = n % 2 ? 165 : 105;
      if (n) g.lineBetween(x - gap, n % 2 ? 105 : 165, x, y);
      const box = this.add.rectangle(x, y, 40, 40, i < done ? 0x2f7a35 : i === done ? 0xc4501a : 0x2a1030)
        .setStrokeStyle(i === this.focus ? 4 : 2, i === this.focus ? 0xe0002a : 0x000000);
      if (i <= done) box.setInteractive({ useHandCursor: true }).on('pointerup', () => { this.focus = i; this.talk(i, false); });
      text(this, x, y, String(n + 1));
    });
    text(this, w / 2 + 20, 222, parts[this.focus].name);
  }
}
