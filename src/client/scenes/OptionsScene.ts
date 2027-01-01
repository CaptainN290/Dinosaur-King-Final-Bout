import { wipeTo } from '../transitions';
import Phaser from 'phaser';
import { onAction } from '../input/actions';
import { saveStatus } from '../progress';
import { backdrop, text } from '../ui';

export class OptionsScene extends Phaser.Scene {
  private focus = 0;
  constructor() { super('options'); }
  create() {
    this.focus = 0;
    const off = onAction(a => {
      if (a === 'back') wipeTo(this, 'menu');
      else if (a === 'confirm') this.items()[this.focus][1]();
      else this.focus = (this.focus + (a === 'next' ? 1 : 2)) % 3;
      this.draw();
    });
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); });
    this.draw();
  }
  private items(): [string, () => void][] {
    return [
      [`SOUND: ${this.sound.mute ? 'OFF' : 'ON'}`, () => {
        this.sound.mute = !this.sound.mute;
        try { localStorage.setItem('dkfb-mute', this.sound.mute ? '1' : ''); } catch { /* private mode */ }
      }],
      ['REPLAY TUTORIAL', () => wipeTo(this, 'tutorial')],
      ['BACK', () => wipeTo(this, 'menu')],
    ];
  }
  private draw() {
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize;
    backdrop(this);
    text(this, w / 2, 40, 'OPTIONS', 16, '#ffa52b');
    text(this, w / 2, h - 30, saveStatus);
    this.items().forEach(([label, act], i) => {
      const y = h / 2 + (i - 1) * 48, on = i === this.focus;
      this.add.rectangle(w / 2, y, 220, 36, 0x111111).setStrokeStyle(on ? 4 : 2, on ? 0xf5820a : 0x000000)
        .setInteractive({ useHandCursor: true }).on('pointerup', () => { this.focus = i; act(); this.draw(); });
      text(this, w / 2, y, label);
    });
  }
}
