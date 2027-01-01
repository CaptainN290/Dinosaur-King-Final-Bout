import { wipeTo } from '../transitions';
import Phaser from 'phaser';
import { takeOver, type Action } from '../input/actions';
import { load, store } from '../progress';
import { backdrop, text } from '../ui';

const KEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'DEL', 'OK'];
// scene to show underneath, highlight box (x from screen width), Dr. Reese's line.
const edge = (w: number) => Math.max(0, Math.min(44, (w - 480) / 2));
const STEPS: [string, (w: number) => number[], string][] = [
  ['menu', w => [w * 0.27 + 10, 74, 240, 46], "Story first. That's where your partner is waiting, and every win there earns you something."],
  ['menu', w => [w * 0.27, 122, 200, 44], 'Practice is for trying things out. No one gets hurt, so experiment.'],
  ['menu', w => [w * 0.27, 170, 200, 44], 'Cards holds everything you have met. Tap your own dinosaur to spend stat points and swap moves.'],
  ['battle', w => [w - edge(w) - 110, 196, 204, 148], 'These are your moves. The small square shows which colour each one beats. Tap one to play it.'],
  ['battle', w => [66 + edge(w), 233, 136, 58], "Watch this. At zero HP your dinosaur is out, so don't let it get that far."],
  ['battle', w => [66 + edge(w), 188, 136, 40], 'Losing or tying builds energy. At three, tap your special to arm it, then pick a move.'],
  ['battle', w => [w / 2, 172, 70, 94], "That's your partner, {name}. Look after each other out there."],
];

export class TutorialScene extends Phaser.Scene {
  private step = -1; private name = ''; private focus = 0; private under = '';
  constructor() { super('tutorial'); }
  preload() { this.load.image('dr_reese', 'assets/dr_reese.png'); }
  create() {
    this.step = -1; this.under = ''; this.name = load().name; this.focus = KEYS.length - 1;
    const off = takeOver(a => this.act(a));
    const type = (e: KeyboardEvent) => { if (this.step < 0 && /^[a-z]$/i.test(e.key)) { this.add_(e.key); this.draw(); } };
    this.input.keyboard?.on('keydown', type);
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => { off(); this.scale.off('resize', this.draw, this); if (this.under) this.scene.stop(this.under); });
    this.scene.bringToTop();
    this.draw();
  }
  private add_(c: string) { this.name = (this.name + c).slice(0, 12); this.focus = KEYS.length - 1; }
  private press(key: string) {
    if (key === 'DEL') this.name = this.name.slice(0, -1);
    else if (key !== 'OK') this.name = (this.name + (this.name ? key.toLowerCase() : key)).slice(0, 12);
    else if (this.name) { const p = load(); p.name = this.name; store(p); this.next(); return; }
    this.draw();
  }
  private act(a: Action) {
    if (this.step >= 0) { if (a === 'back') this.finish(); else if (a === 'confirm') this.next(); return; }
    if (a === 'confirm') this.press(KEYS[this.focus]);
    else if (a === 'back') this.press('DEL');
    else { this.focus = (this.focus + (a === 'next' ? 1 : KEYS.length - 1)) % KEYS.length; this.draw(); }
  }
  private next() {
    if (++this.step >= STEPS.length) { this.finish(); return; }
    const scene = STEPS[this.step][0];
    if (scene !== this.under) {
      if (this.under) this.scene.stop(this.under);
      this.under = scene;
      this.scene.launch(scene, scene === 'battle' ? { demo: true } : {});
    }
    this.draw();
  }
  private finish() {
    const p = load(); p.name ||= this.name || 'Alex'; p.tutorial = true; store(p);
    if (this.under) { this.scene.stop(this.under); this.under = ''; } // before starting the menu, or it gets stopped again
    wipeTo(this, 'menu');
  }
  private reese(x: number, y: number) {
    if (this.textures.exists('dr_reese')) { const i = this.add.image(x, y, 'dr_reese'); i.setScale(Math.min(64 / i.width, 70 / i.height)); }
    else { this.add.rectangle(x, y, 64, 70, 0xd95f00).setStrokeStyle(3, 0xf7c35f); text(this, x, y, 'DR.\nREESE'); }
  }
  private draw() {
    this.tweens.killAll();
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale.gameSize;
    if (h > w) { backdrop(this); text(this, w / 2, h / 2, 'TURN YOUR PHONE\nSIDEWAYS'); return; }
    if (this.step < 0) {
      backdrop(this);
      this.reese(52, 56);
      text(this, w / 2 + 30, 40, "I'm Dr. Reese. Before anything else,\nwhat should we call you?");
      text(this, w / 2, 92, this.name || '_', 16, '#ffa52b');
      KEYS.forEach((k, i) => {
        const x = w / 2 + (i % 7 - 3) * 46, y = 124 + Math.floor(i / 7) * 34;
        this.add.rectangle(x, y, 40, 28, 0x111111).setStrokeStyle(i === this.focus ? 4 : 2, i === this.focus ? 0xf5820a : 0x000000)
          .setInteractive({ useHandCursor: true }).on('pointerup', () => { this.focus = i; this.press(k); });
        text(this, x, y, k);
      });
      return;
    }
    const [, box, line] = STEPS[this.step], [x, y, bw, bh] = box(w);
    const dim = (l: number, t: number, rw: number, rh: number) => this.add.rectangle(l, t, rw, rh, 0x000000, 0.72).setOrigin(0);
    dim(0, 0, w, y - bh / 2); dim(0, y + bh / 2, w, h - y - bh / 2);
    dim(0, y - bh / 2, x - bw / 2, bh); dim(x + bw / 2, y - bh / 2, w - x - bw / 2, bh);
    this.tweens.add({ targets: this.add.rectangle(x, y, bw, bh).setStrokeStyle(4, 0xf5820a), alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
    const top = y > 150 ? 52 : 214;
    this.add.rectangle(w / 2, top, 460, 76, 0x000000, 0.96).setStrokeStyle(3, 0xf5820a);
    this.reese(w / 2 - 192, top);
    text(this, w / 2 + 34, top, line.replace('{name}', load().name)).setWordWrapWidth(360);
    this.add.zone(w / 2, h / 2, w, h).setInteractive().on('pointerup', () => this.next());
    text(this, 34 + edge(w), top > 150 ? 24 : h - 24, 'SKIP').setInteractive().on('pointerup', () => this.finish());
  }
}
