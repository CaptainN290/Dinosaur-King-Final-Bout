import Phaser from 'phaser';
import { owns } from '../progress';
import { onAction } from '../input/actions';
import { backdrop, text } from '../ui';
import { wipeTo } from '../transitions';

const MODES = [['STORY', 'story'], ['PRACTICE', 'battle'], ['CARDS', 'cards'], ['OPTIONS', 'options']];

export class MenuScene extends Phaser.Scene {
  private focus = 0;
  private items: Phaser.GameObjects.Container[] = [];
  private art?: Phaser.GameObjects.Image;
  private note!: Phaser.GameObjects.Text;
  constructor() { super('menu'); }
  preload() { MODES.forEach(([m]) => this.load.image(`menu_${m.toLowerCase()}`, `assets/menu_${m.toLowerCase()}.png`)); }
  create() {
    const off = onAction(a => {
      if (a === 'confirm') this.choose(this.focus);
      else if (a === 'back') wipeTo(this, 'title');
      else this.select((this.focus + (a === 'next' ? 1 : MODES.length - 1)) % MODES.length);
    });
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.build, this); });
    this.build();
  }
  // Built once per screen size; selection changes only tween what is already there.
  private build() {
    this.tweens.killAll();
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize, tall = h > w;
    backdrop(this);
    const ax = tall ? w / 2 : w * 0.73, ay = tall ? h * 0.24 : h * 0.5;
    const card = this.add.rectangle(ax, ay, 132, 132, 0xffffff).setAngle(9);
    this.add.rectangle(ax, ay, 120, 120, 0x000000).setAngle(9);
    this.art = this.textures.exists('menu_story') ? this.add.image(ax, ay, 'menu_story') : undefined;
    this.tweens.add({ targets: card, angle: { from: -60, to: 9 }, duration: 420, ease: 'Back.easeOut' });
    text(this, tall ? w / 2 : 92, 24, 'SELECT MODE', 16).setAngle(-6);
    const x = tall ? w / 2 - 12 : w * 0.27, top = tall ? h * 0.5 : 74;
    this.items = MODES.map(([label], i) => {
      const slab = this.add.graphics(), name = text(this, 0, 0, label, 18);
      const item = this.add.container(-220, top + i * 48, [slab, name]).setSize(190, 40).setAngle(-6)
        .setInteractive({ useHandCursor: true });
      item.on('pointerover', () => this.select(i)).on('pointerup', () => this.choose(i));
      this.tweens.add({ targets: item, x: x + (i === this.focus ? 24 : 0), duration: 320, delay: 90 + i * 60, ease: 'Cubic.easeOut' });
      return item;
    });
    this.note = text(this, w / 2, h - 20, '', 10);
    this.paint();
  }
  private paint() {
    const { width: w, height: h } = this.scale.gameSize;
    const x = h > w ? w / 2 - 12 : w * 0.27;
    this.items.forEach((item, i) => {
      const on = i === this.focus, [slab, name] = item.list as [Phaser.GameObjects.Graphics, Phaser.GameObjects.Text];
      const quad = (c: number, dx: number, dy: number) => slab.fillStyle(c)
        .fillTriangle(-92 + dx, -18 + dy, 100 + dx, -20 + dy, 84 + dx, 18 + dy)
        .fillTriangle(-92 + dx, -18 + dy, 84 + dx, 18 + dy, -104 + dx, 16 + dy);
      slab.clear();
      if (on) { quad(0xf5820a, 10, 6); quad(0xffffff, 0, 0); slab.fillStyle(0xf5820a).fillTriangle(-128, -14, -98, 0, -128, 12); }
      else quad(0x000000, 0, 0);
      name.setColor(on ? '#000000' : '#ffffff').setStroke(on ? '#ffffff' : '#000000', 2);
      if (item.x > -200) { this.tweens.killTweensOf(item); this.tweens.add({ targets: item, x: x + (on ? 24 : 0), scale: on ? 1.15 : 0.85, duration: 180, ease: 'Back.easeOut' }); }
      else item.setScale(on ? 1.15 : 0.85);
    });
    const key = `menu_${MODES[this.focus][0].toLowerCase()}`;
    if (this.art && this.textures.exists(key)) {
      this.art.setTexture(key).setDisplaySize(96, 96);
      const { scaleX, scaleY } = this.art;
      this.tweens.killTweensOf(this.art);
      this.tweens.add({ targets: this.art, scaleX: { from: scaleX * 1.4, to: scaleX }, scaleY: { from: scaleY * 1.4, to: scaleY }, duration: 200, ease: 'Cubic.easeOut' });
    }
  }
  private select(i: number) {
    if (i === this.focus) return;
    this.focus = i; this.note.setText(''); this.paint();
  }
  private choose(i: number) {
    this.select(i);
    const scene = MODES[i][1];
    if (scene === 'battle' && !owns('daspletosaurus')) this.note.setText('FINISH THE PROLOGUE FIRST');
    else wipeTo(this, scene);
  }
}
