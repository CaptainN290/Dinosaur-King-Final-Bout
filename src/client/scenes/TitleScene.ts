import Phaser from 'phaser';
import { emit, onAction } from '../input/actions';
import { backdrop, text } from '../ui';

export class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  preload() { this.load.image('title_logo', 'assets/title_logo.png'); }
  create() {
    const off = onAction(a => { if (a === 'confirm') this.scene.start('battle'); });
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
    if (this.textures.exists('title_logo')) {
      const logo = this.add.image(w / 2, h * 0.4, 'title_logo');
      logo.setScale(Math.min(1, (w * 0.9) / logo.width, (h * 0.5) / logo.height));
    } else {
      text(this, w / 2, h * 0.35, 'DINOSAUR KING', 16);
      text(this, w / 2, h * 0.47, 'FINAL BOUT', 24, '#ff9a2e');
    }
    this.tweens.add({ targets: text(this, w / 2, h * 0.72, 'TAP TO START'), alpha: 0.15, duration: 600, yoyo: true, repeat: -1 });
    text(this, w / 2, h - 24, 'Unofficial fan game');
  }
}
