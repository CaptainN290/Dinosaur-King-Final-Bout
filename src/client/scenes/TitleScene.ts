import { wipeTo } from '../transitions';
import Phaser from 'phaser';
import { emit, onAction } from '../input/actions';
import { load } from '../progress';
import { backdrop, text, scenery } from '../ui';

export class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  preload() { this.load.image('title_logo', 'assets/title_logo.png'); this.load.image('bg_title', 'assets/bg_title.png'); }
  create() {
    const off = onAction(a => { if (a === 'confirm') wipeTo(this, load().tutorial ? 'menu' : 'tutorial'); });
    const tap = () => {
      if (this.sys.game.device.fullscreen.available && !this.scale.isFullscreen) this.scale.startFullscreen();
      emit('confirm');
    };
    this.input.on('pointerup', tap);
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.input.off('pointerup', tap); this.scale.off('resize', this.draw, this); });
    this.draw();
  }
  private draw() {
    this.tweens.killAll();
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize;
    backdrop(this);
    scenery(this, { id: 'title', sky: '0x4a1030', ground: '0x2a0a14', detail: '0x1a0508', shape: 'hills' }, w, h);
    if (!this.textures.exists('bg_title')) this.add.circle(w * 0.8, h * 0.28, 26, 0xf5820a, 0.8);
    if (this.textures.exists('title_logo')) {
      const logo = this.add.image(w / 2, h * 0.4, 'title_logo');
      logo.setScale(Math.min(1, (w * 0.9) / logo.width, (h * 0.5) / logo.height));
    } else {
      text(this, w / 2, h * 0.35, 'DINOSAUR KING', 16);
      text(this, w / 2, h * 0.47, 'FINAL BOUT', 24, '#ffa52b');
    }
    this.tweens.add({ targets: text(this, w / 2, h * 0.72, 'TAP TO START'), alpha: 0.15, duration: 600, yoyo: true, repeat: -1 });
    text(this, w / 2, h - 24, 'Unofficial fan game - build 8');
  }
}
