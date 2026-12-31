import '@fontsource/press-start-2p';
import { MenuScene } from './scenes/MenuScene';
import { StoryScene } from './scenes/StoryScene';
import { CardsScene } from './scenes/CardsScene';
import { sync } from './progress';
import './transitions';
import { SplashScene } from './scenes/SplashScene';
import './input/gamepad';
import { OptionsScene } from './scenes/OptionsScene';
import { TutorialScene } from './scenes/TutorialScene';
import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene';
import { BattleScene } from './scenes/BattleScene';

// Low resolution scaled up gives the pixel look. Short side is 270.
function size() {
  const el = document.getElementById('game')!;
  const w = el.clientWidth || 270, h = el.clientHeight || 480;
  return w > h ? { width: Math.max(480, Math.round(270 * w / h)), height: 270 } : { width: 270, height: Math.round(270 * h / w) };
}
await document.fonts.load('8px "Press Start 2P"').catch(() => {});
await sync();
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', pixelArt: true, scene: [SplashScene, OptionsScene, TitleScene, MenuScene, StoryScene, CardsScene, BattleScene, TutorialScene],
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, ...size() },
});
// Phones report the old size for a moment after rotating, so measure again a few times.
function refit() {
  window.scrollTo(0, 0);
  game.scale.getParentBounds();
  const s = size();
  if (s.width !== game.scale.width || s.height !== game.scale.height) game.scale.setGameSize(s.width, s.height);
  game.scale.refresh();
}
const settle = () => [50, 300, 800].forEach(t => setTimeout(refit, t));
window.addEventListener('resize', settle);
window.addEventListener('orientationchange', settle);
window.visualViewport?.addEventListener('resize', settle);
document.addEventListener('gesturestart', e => e.preventDefault());
