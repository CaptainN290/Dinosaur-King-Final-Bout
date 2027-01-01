import { wipeTo } from '../transitions';
/// <reference types="vite/client" />
import Phaser from 'phaser';
import { onAction, type Action } from '../input/actions';
import { fields } from '../data';
import { backdrop, text, scenery, slant } from '../ui';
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
  private result?: object; private play?: number;
  init(d: { won?: number; result?: object; play?: number }) { this.won = d.won; this.result = d.result; this.play = d.play; }
  preload() { parts.forEach(p => p.art && this.load.image(p.art, `assets/${p.art}.png`));
    speakers.forEach(s => this.load.image(`icon_${slug(s)}`, `assets/icon_${slug(s)}.png`));
    this.load.image('dialogue_box', 'assets/dialogue_box.png');
    fields.forEach(f => this.load.image(`bg_${f.id}`, `assets/bg_${f.id}.png`));
  }
  create() {
    const p = load();
    this.lines = null; this.shown = -1; const newest = Math.min(p.done, parts.length - 1);
    this.focus = Math.min(this.registry.get('storyFocus') ?? newest, newest);
    const off = onAction(a => this.act(a));
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    if (this.play !== undefined) this.talk(this.play, false);
    else if (this.won !== undefined) this.talk(this.won, true); else this.draw();
  }
  private act(a: Action) {
    if (this.lines) {
      if (a === 'confirm') this.advance(); else if (a === 'back') { if (this.post && this.result) this.finish(); else { this.lines = null; this.draw(); } }
    } else if (a === 'back') wipeTo(this, 'menu');
    else if (a === 'confirm') this.talk(this.focus, false);
    else {
      const max = Math.min(load().done, parts.length - 1);
      this.focus = (this.focus + (a === 'next' ? 1 : max)) % (max + 1);
      this.draw();
    }
  }
  private talk(part: number, post: boolean) {
    this.part = this.focus = part; this.post = post; this.registry.set('storyFocus', part); this.i = 0;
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
    if (this.post && this.result) { wipeTo(this, 'result', this.result); return; }
    // Move on to the next stop only within this chapter.
    const chapter = (n: number) => chapters.findIndex(c => c.parts.includes(parts[n]));
    const n = this.part + 1;
    this.lines = null; this.focus = p.done === n && n < parts.length && chapter(n) === chapter(this.part) ? n : this.part; this.draw();
  }
  private shown = -1;
  private draw() {
    this.registry.set('storyFocus', this.focus);
    this.tweens.killAll();
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize;
    backdrop(this);
    if (h > w) text(this, w / 2, h / 2, 'TURN YOUR PHONE\nSIDEWAYS');
    else if (this.lines) this.drawTalk(w, h);
    else this.drawMap(w, h);
  }
  private drawTalk(w: number, h: number) {
    const p = parts[this.part], [who, line] = this.lines![this.i], name = load().name;
    if (p.art && this.textures.exists(p.art)) this.add.image(w / 2, h / 2, p.art).setDisplaySize(480, 270);
    else {
      scenery(this, fields.find(f => f.id === p.field)!, w, h);
      text(this, w / 2, 80, p.place.toUpperCase(), 16, '#ffa52b');
    }
    if (this.textures.exists('dialogue_box')) this.add.image(w / 2, 202, 'dialogue_box').setDisplaySize(460, 96);
    else this.add.rectangle(w / 2, 202, 460, 96, 0x000000, 0.94).setStrokeStyle(3, 0xf5820a);
    const cx = who ? w / 2 + 35 : w / 2;
    if (who) {
      const key = `icon_${slug(who)}`, x = w / 2 - 188;
      this.add.rectangle(x, 202, 68, 68, 0xd95f00).setStrokeStyle(3, 0xf7c35f);
      if (this.textures.exists(key)) this.add.image(x, 202, key).setDisplaySize(64, 64);
      else text(this, x, 202, (who === '{name}' ? name : who.replace(/^Dr\. /, '')).slice(0, 3).toUpperCase(), 16);
    }
    text(this, cx, 168, who.replace('{name}', name).toUpperCase(), 8, '#ffa52b');
    text(this, cx, 208, line.replaceAll('{name}', name)).setWordWrapWidth(360);
    this.add.zone(w / 2, h / 2, w, h).setInteractive().on('pointerup', () => this.advance());
  }
  private drawMap(w: number, h: number) {
    const done = load().done;
    let start = 0, c = 0;
    while (c < chapters.length - 1 && this.focus >= start + chapters[c].parts.length) start += chapters[c++].parts.length;
    const list = chapters[c].parts, gap = (w - 80) / Math.max(1, list.length - 1), edge = Math.max(0, (w - 500) / 2);
    const fresh = this.shown !== c, sel = parts[this.focus];
    this.shown = c;
    scenery(this, fields.find(f => f.id === sel.field)!, w, h);
    this.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.6);
    const g = this.add.graphics();
    const tab = (x: number, label: string, act?: () => void) => {
      const box = slant(this, x, 28, 76, 28, act ? 0x000000 : 0x444444);
      if (act) this.add.zone(x, 28, 84, 36).setInteractive({ useHandCursor: true }).on('pointerup', act);
      text(this, x, 28, label);
      return box;
    };
    slant(this, w / 2 + 5, 35, 230, 46, 0x000000).setAngle(-3);
    slant(this, w / 2, 30, 230, 46, 0xf5820a).setAngle(-3);
    text(this, w / 2, 22, `CHAPTER ${c + 1}`, 16).setAngle(-3);
    text(this, w / 2, 42, chapters[c].title.toUpperCase()).setAngle(-3);
    tab(46 + edge, c ? `< CH ${c}` : 'MENU', () => { if (c) { this.focus = start - 1; this.draw(); } else wipeTo(this, 'menu'); });
    const after = start + list.length;
    if (c + 1 < chapters.length) tab(w - 46 - edge, done >= after ? `CH ${c + 2} >` : 'LOCKED', done >= after ? () => { this.focus = after; this.draw(); } : undefined);
    const at = (n: number) => ({ x: list.length > 1 ? 40 + n * gap : w / 2, y: n % 2 ? 160 : 100 });
    list.forEach((_, n) => {
      const i = start + n, { x, y } = at(n), on = i === this.focus, open = i <= done;
      // Trail of footprints between stops.
      if (n) for (let k = 1; k < 7; k++) {
        const p = at(n - 1), px = p.x + (x - p.x) * k / 7, py = p.y + (y - p.y) * k / 7 + (k % 2 ? 4 : -4);
        g.fillStyle(open ? 0xf5820a : 0x666666).fillTriangle(px - 4, py - 3, px + 5, py, px - 4, py + 3);
      }
      const size = on ? 38 : 30;
      const ring = this.add.rectangle(0, 0, size + 8, size + 8, on ? 0xffffff : 0x000000);
      const box = this.add.rectangle(0, 0, size, size, i < done ? 0xf5820a : open ? 0xd95f00 : 0x333333);
      const node = this.add.container(x, y, [ring.setAngle(45), box.setAngle(45), text(this, 0, 0, open ? String(n + 1) : '?', on ? 16 : 12)]);
      if (open) ring.setInteractive({ useHandCursor: true }).on('pointerup', () => { this.focus = i; this.talk(i, false); });
      if (fresh) { node.setScale(0); this.tweens.add({ targets: node, scale: 1, delay: n * 70, duration: 280, ease: 'Back.easeOut' }); }
      if (on) {
        const claw = this.add.triangle(x, y - 40, 0, 0, 18, 0, 9, 14, 0xffffff);
        this.tweens.add({ targets: claw, y: y - 34, duration: 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    });
    slant(this, w / 2 + 6, 222, 340, 50, 0xf5820a, 1, 12);
    slant(this, w / 2, 218, 340, 50, 0x000000, 1, 12);
    text(this, w / 2, 209, sel.name.toUpperCase(), 13).setWordWrapWidth(310);
    text(this, w / 2, 231, `${sel.place.toUpperCase()}  -  ${this.focus < done ? 'CLEARED' : 'NEW'}`, 8, '#ffa52b');
    this.add.zone(w / 2, 218, 340, 50).setInteractive({ useHandCursor: true }).on('pointerup', () => this.talk(this.focus, false));
  }
}
