import { wipeTo } from '../transitions';
import Phaser from 'phaser';
import { onAction } from '../input/actions';

export class SplashScene extends Phaser.Scene {
  constructor() { super('splash'); }
  preload() { this.load.image('logoscreen', 'assets/logoscreen.jpg'); this.load.audio('music', 'assets/music.mp3'); }
  create() {
    const { width: w, height: h } = this.scale.gameSize;
    this.cameras.main.setBackgroundColor('#000000').fadeIn(800);
    if (this.textures.exists('logoscreen')) {
      this.textures.get('logoscreen').setFilter(Phaser.Textures.FilterMode.LINEAR);
      const logo = this.add.image(w / 2, h / 2, 'logoscreen');
      logo.setScale(Math.min(w / logo.width, h / logo.height, 1.6));
    }
    // Browsers only allow sound after the first tap, so wait for the unlock.
    if (this.cache.audio.exists('music')) {
      const play = () => this.sound.play('music', { loop: true, volume: 0.6 });
      if (this.sound.locked) this.sound.once('unlocked', play); else play();
    }
    try { this.sound.mute = localStorage.getItem('dkfb-mute') === '1'; } catch { /* private mode */ }
    const go = () => wipeTo(this, 'title');
    const off = onAction(go);
    this.events.once('shutdown', off);
    this.time.delayedCall(2200, go);
    this.input.once('pointerup', go);
  }
}
