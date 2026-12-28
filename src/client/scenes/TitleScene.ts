import Phaser from 'phaser';
import data from '../../../data/title.json';
import { emit, onAction } from '../input/actions';

export class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  preload() {
    const names = ['title_bg_landscape', 'title_bg_portrait', 'title_logo', ...data.cast.map(c => c.key)];
    names.forEach(n => this.load.image(n, `assets/${n}.png`));
  }
  create() {
    const off = onAction(a => { if (a === 'confirm') this.scene.start('battle'); });
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    this.draw();
  }
  // Real art if present, otherwise a labeled box.
  private slot(key: string, label: string, x: number, y: number, w: number, h: number, color: number) {
    if (this.textures.exists(key)) { this.add.image(x, y, key).setDisplaySize(w, h); return; }
    this.add.rectangle(x, y, w, h, color).setStrokeStyle(6, 0x0b1b1e);
    this.text(x, y, label, 26);
  }
  private text(x: number, y: number, s: string, size: number) {
    return this.add.text(x, y, s, { fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: `${size}px`,
      color: '#fff6d6', stroke: '#0b1b1e', strokeThickness: 6 }).setOrigin(0.5);
  }
  private draw() {
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize;
    const bg = h > w ? 'title_bg_portrait' : 'title_bg_landscape';
    if (this.textures.exists(bg)) {
      const img = this.add.image(w / 2, h / 2, bg);
      img.setScale(Math.max(w / img.width, h / img.height));
    } else this.add.rectangle(w / 2, h / 2, w, h, 0x1f5c5a);
    this.slot('title_logo', data.title, w / 2, h * 0.16, 480, 180, 0xd9542b);
    this.text(w / 2, h * 0.31, data.subtitle, 28);
    const gap = Math.min(w / 4, 240), cw = gap * 0.9;
    data.cast.forEach((c, i) =>
      this.slot(c.key, c.label, w / 2 + (i - 1.5) * gap, h * 0.57, cw, cw * 1.5, 0x3f7f4a));
    const btn = this.add.rectangle(w / 2, h * 0.87, 360, 100, 0xf2b233)
      .setStrokeStyle(8, 0x0b1b1e).setInteractive({ useHandCursor: true });
    btn.on('pointerup', () => emit('confirm'));
    this.text(btn.x, btn.y, 'Start', 38);
  }
}
