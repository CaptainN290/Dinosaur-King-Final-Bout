import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { BattleScene } from './scenes/BattleScene';

// Short side is always 720; long side follows the screen.
function size() {
  const el = document.getElementById('game')!;
  const w = el.clientWidth || 720, h = el.clientHeight || 1280;
  const long = Math.round(720 * Math.min(2.2, Math.max(w, h) / Math.min(w, h)));
  return w > h ? { width: long, height: 720 } : { width: 720, height: long };
}
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', pixelArt: true, scene: [TitleScene, BattleScene],
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, ...size() },
});
window.addEventListener('resize', () => {
  const s = size();
  if (s.width !== game.scale.width || s.height !== game.scale.height) game.scale.setGameSize(s.width, s.height);
  game.scale.refresh();
});
