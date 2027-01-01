import Phaser from 'phaser';
// Diagonal wipe on its own top scene, so other scenes' redraws can't interrupt it.
export class WipeScene extends Phaser.Scene {
  private busy = false; private target = ''; private pending?: () => void;
  constructor() { super({ key: 'wipe', active: true }); }
  run(from: Phaser.Scene, key: string, data: object) {
    // A scene that has just arrived may ask to move on before the reveal ends: keep that request.
    if (this.busy) { if (from.scene.key === this.target) this.pending = () => this.run(from, key, data); return; }
    this.busy = true; this.target = key;
    const { width: w, height: h } = this.scale.gameSize, lean = h * 0.5;
    this.scene.bringToTop();
    const block = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive();
    const slabs = [0xf5820a, 0xffffff, 0x000000].map(c => this.add.graphics({ x: -w - lean * 2, y: 0 })
      .fillStyle(c).fillTriangle(0, 0, w + lean, 0, w, h).fillTriangle(0, 0, w, h, -lean, h));
    this.tweens.add({ targets: slabs, x: 0, duration: 200, ease: 'Cubic.easeIn', delay: this.tweens.stagger(45, {}),
      onComplete: () => {
        this.game.scene.getScene(key).events.once('create', () => {
          this.tweens.add({ targets: [...slabs].reverse(), x: w + lean * 2, duration: 260, ease: 'Cubic.easeOut',
            delay: this.tweens.stagger(45, {}),
            onComplete: () => { slabs.forEach(s => s.destroy()); block.destroy(); this.busy = false; const next = this.pending; this.pending = undefined; next?.(); } });
        });
        from.scene.start(key, data);
      } });
  }
}
export const wipeTo = (from: Phaser.Scene, key: string, data: object = {}) =>
  (from.scene.get('wipe') as WipeScene).run(from, key, data);
