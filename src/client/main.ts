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
  if (h >= w) return { width: 270, height: Math.round(270 * h / w) };
  // Match the screen's shape exactly; squarer screens get extra height instead of bars.
  return w / h >= 480 / 270 ? { width: Math.round(270 * w / h), height: 270 } : { width: 480, height: Math.round(480 * h / w) };
}
await document.fonts.load('8px "Press Start 2P"').catch(() => {});
await sync();
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', pixelArt: true, scene: [SplashScene, OptionsScene, TitleScene, MenuScene, StoryScene, CardsScene, BattleScene, TutorialScene],
  scale: { mode: Phaser.Scale.NONE, ...size() },
});
// Some phones report rotation late or not at all, so also check the screen's size regularly.
let last = '';
function refit() {
  const el = document.getElementById('game')!, now = `${el.clientWidth}x${el.clientHeight}`;
  if (now === last) return;
  last = now;
  window.scrollTo(0, 0);
  const s = size();
  game.scale.resize(s.width, s.height);
}
setInterval(refit, 250);
window.addEventListener('resize', refit);
document.addEventListener('gesturestart', e => e.preventDefault());
