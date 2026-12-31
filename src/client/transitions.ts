import Phaser from 'phaser';
// Fades between every pair of screens.
const proto = Phaser.Scenes.ScenePlugin.prototype as any, start = proto.start;
let busy = false;
proto.start = function (this: any, key: string, data?: object) {
  if (busy) return this;
  busy = true;
  const cam = this.scene.cameras.main;
  cam.fadeOut(160);
  cam.once('camerafadeoutcomplete', () => {
    const next = this.scene.game.scene.getScene(key);
    next.events.once('create', () => { busy = false; next.cameras.main.fadeIn(220); });
    start.call(this, key, data ?? {}); // otherwise a scene keeps its last visit's data
  });
  return this;
};
