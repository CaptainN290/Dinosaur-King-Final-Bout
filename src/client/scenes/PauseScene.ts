import Phaser from 'phaser';
import { takeOver } from '../input/actions';
import { text, slant } from '../ui';
import { wipeTo } from '../transitions';

type Info = { dino: string; name: string; story: boolean; boot: object };

export class PauseScene extends Phaser.Scene {
  private info!: Info; private focus = 0; private closing = false; private opts: Phaser.GameObjects.Container[] = [];
  constructor() { super('pause'); }
  init(d: Info) { this.info = d; this.focus = 0; this.closing = false; }
  create() {
    const release = takeOver(a => {
      if (a === 'back') this.run(0);
      else if (a === 'confirm') this.run(this.focus);
      else this.select((this.focus + (a === 'next' ? 1 : 3)) % 4);
    });
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => { release(); this.scale.off('resize', this.build, this); });
    this.build();
  }
  private build() {
    this.tweens.killAll();
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize, id = this.info.dino;
    this.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.85).setInteractive();
    const slab = this.add.graphics().fillStyle(0xf5820a).fillTriangle(0, 0, w * 0.54, 0, w * 0.36, h).fillTriangle(0, 0, w * 0.36, h, 0, h)
      .fillStyle(0xffffff).fillTriangle(w * 0.56, 0, w * 0.59, 0, w * 0.41, h).fillTriangle(w * 0.56, 0, w * 0.41, h, w * 0.38, h)
      .fillStyle(0x000000, 0.35);
    for (let i = 0; i < 3; i++) slab.fillTriangle(20 + i * 34, -6, 40 + i * 34, -6, -20 + i * 20, h * 0.8);
    this.tweens.add({ targets: slab, x: { from: -w * 0.6, to: 0 }, duration: 240, ease: 'Cubic.easeOut' });
    if (this.textures.exists(id)) {
      const x = w * 0.24, y = h * 0.52;
      const shadow = this.add.image(x + 9, y + 7, id).setTint(0x000000), dino = this.add.image(x, y, id);
      const scale = Math.min(w * 0.52 / dino.width, h * 0.9 / dino.height);
      for (const [pic, to] of [[shadow, x + 9], [dino, x]] as const) {
        pic.setScale(scale);
        this.tweens.add({ targets: pic, x: { from: -w * 0.3, to }, delay: 60, duration: 320, ease: 'Back.easeOut' });
      }
    }
    slant(this, w * 0.2, h - 22, 180, 30, 0x000000);
    text(this, w * 0.2, h - 22, this.info.name.toUpperCase(), 12);
    text(this, w * 0.76, 34, 'PAUSE', 30, '#ffa52b').setAngle(-8);
    this.opts = ['RESUME', this.sound.mute ? 'SOUND: OFF' : 'SOUND: ON', 'RESTART', 'QUIT'].map((label, i) => {
      const item = this.add.container(w + 160, 90 + i * 46, [this.add.graphics(), text(this, 0, 0, label, 16)])
        .setSize(180, 40).setAngle(i % 2 ? 4 : -6).setInteractive({ useHandCursor: true });
      item.on('pointerover', () => this.select(i)).on('pointerup', () => this.run(i));
      this.tweens.add({ targets: item, x: w * 0.77 - i * 10, delay: 80 + i * 55, duration: 260, ease: 'Back.easeOut' });
      return item;
    });
    this.paint();
  }
  private paint() {
    this.opts.forEach((item, i) => {
      const on = i === this.focus, [slab, label] = item.list as [Phaser.GameObjects.Graphics, Phaser.GameObjects.Text];
      const quad = (c: number, d: number) => slab.fillStyle(c)
        .fillTriangle(-84 + d, -18 + d, 94 + d, -20 + d, 78 + d, 17 + d).fillTriangle(-84 + d, -18 + d, 78 + d, 17 + d, -98 + d, 19 + d);
      slab.clear();
      if (on) { quad(0xf5820a, 7); quad(0xffffff, 0); } else quad(0x000000, 0);
      label.setColor(on ? '#000000' : '#ffffff').setStroke(on ? '#ffffff' : '#000000', 2);
      item.setScale(on ? 1.15 : 0.9);
    });
  }
  private select(i: number) { if (i !== this.focus) { this.focus = i; this.paint(); } }
  private run(i: number) {
    if (this.closing) return;
    this.select(i);
    if (i === 1) {
      this.sound.mute = !this.sound.mute;
      try { localStorage.setItem('dkfb-mute', this.sound.mute ? '1' : ''); } catch { /* private mode */ }
      (this.opts[1].list[1] as Phaser.GameObjects.Text).setText(this.sound.mute ? 'SOUND: OFF' : 'SOUND: ON');
      return;
    }
    this.closing = true;
    const battle = this.scene.get('battle');
    this.tweens.add({ targets: this.cameras.main, alpha: 0, duration: 140, onComplete: () => {
      this.scene.resume('battle');
      this.scene.stop();
      if (i === 2) wipeTo(battle, 'battle', this.info.boot);
      if (i === 3) wipeTo(battle, this.info.story ? 'story' : 'menu');
    } });
  }
}
