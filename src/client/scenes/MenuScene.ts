import Phaser from 'phaser';
import { owns } from '../progress';
import { onAction } from '../input/actions';
import { backdrop, text } from '../ui';

// [label, scene]. An empty scene means not built yet.
const MODES = [['STORY', 'story'], ['PRACTICE', 'battle'], ['CARDS', 'cards'], ['OPTIONS', '']];

export class MenuScene extends Phaser.Scene {
  private focus = 0; private note = '';
  constructor() { super('menu'); }
  preload() { MODES.forEach(([m]) => this.load.image(`menu_${m.toLowerCase()}`, `assets/menu_${m.toLowerCase()}.png`)); }
  create() {
    this.note = '';
    const off = onAction(a => {
      if (a === 'confirm') this.choose(this.focus);
      else if (a === 'back') this.scene.start('title');
      else { this.focus = (this.focus + (a === 'next' ? 1 : MODES.length - 1)) % MODES.length; this.draw(); }
    });
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    this.draw();
  }
  private choose(i: number) {
    this.focus = i;
    const [label, scene] = MODES[i];
    if (label === 'OPTIONS') { this.sound.mute = !this.sound.mute; this.note = this.sound.mute ? 'SOUND OFF' : 'SOUND ON'; this.draw(); }
    else if (scene === 'battle' && !owns('daspletosaurus')) { this.note = 'FINISH THE PROLOGUE FIRST'; this.draw(); }
    else if (scene) this.scene.start(scene);
    else { this.note = `${label} IS COMING SOON`; this.draw(); }
  }
  private draw() {
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize, tall = h > w;
    backdrop(this);
    text(this, w / 2, 36, 'SELECT MODE', 16, '#ff9a2e');
    MODES.forEach(([label], i) => {
      const x = w / 2 + (tall ? (i % 2 ? 56 : -56) : (i - 1.5) * 112);
      const y = h / 2 + (tall ? (i < 2 ? -56 : 56) : 0);
      const on = i === this.focus;
      this.add.rectangle(x, y, 96, 96, 0x3a0a12).setStrokeStyle(on ? 6 : 2, on ? 0xff9a2e : 0x23050a)
        .setInteractive({ useHandCursor: true }).on('pointerup', () => this.choose(i));
      const key = `menu_${label.toLowerCase()}`, art = this.textures.exists(key);
      if (art) this.add.image(x, y - 10, key).setDisplaySize(64, 64);
      text(this, x, art ? y + 36 : y, label);
    });
    text(this, w / 2, h - 32, this.note);
  }
}
