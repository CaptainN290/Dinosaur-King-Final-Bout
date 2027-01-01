import Phaser from 'phaser';
export const FONT = 'Anton';
export function text(s: Phaser.Scene, x: number, y: number, t: string, size = 8, color = '#ffffff') {
  return s.add.text(Math.round(x), Math.round(y), t, { fontFamily: FONT, fontSize: `${Math.round(size * 1.25)}px`, color, align: 'center',
    stroke: '#000000', strokeThickness: size > 8 ? 4 : 2, wordWrap: { width: s.scale.width - 16 } }).setOrigin(0.5);
}
// Black field, crimson diagonal, three claw slashes and a row of teeth.
export function backdrop(s: Phaser.Scene, fill = true) {
  const { width: w, height: h } = s.scale.gameSize, g = s.add.graphics();
  if (fill) {
    g.fillStyle(0x000000).fillRect(0, 0, w, h);
    g.fillStyle(0xd95f00).fillTriangle(w * 0.45, 0, w, 0, w, h).fillTriangle(w * 0.45, 0, w, h, w * 0.2, h);
    g.fillStyle(0xffffff).fillTriangle(w * 0.43, 0, w * 0.445, 0, w * 0.19, h);
    g.fillStyle(0x000000, 0.4);
    // Three claw marks tearing in from the top right corner.
    g.fillTriangle(w - 42, -4, w - 24, -4, w - 140, h * 0.55).fillTriangle(w - 10, -8, w + 10, 10, w - 120, h * 0.72).fillTriangle(w + 4, 24, w + 4, 44, w - 96, h * 0.86);
  }
  g.fillStyle(0xffffff);
  for (let x = 0; x < w; x += 22) g.fillTriangle(x, h, x + 11, h - 9 - (x % 3) * 2, x + 22, h);
  g.fillStyle(0xf5820a).fillTriangle(0, 0, w, 0, 0, 7);
}
// Battlefield: the owner's bg_<id>.png if present, otherwise simple drawn scenery.
export function scenery(s: Phaser.Scene, f: { id: string; sky: string; ground: string; detail: string; shape: string }, w: number, h: number) {
  if (s.textures.exists(`bg_${f.id}`)) s.add.image(w / 2, h / 2, `bg_${f.id}`).setDisplaySize(w, h);
  else {
    const g = s.add.graphics(), y = h * 0.6;
    g.fillStyle(Number(f.sky)).fillRect(0, 0, w, y).fillStyle(Number(f.ground)).fillRect(0, y, w, h - y).fillStyle(Number(f.detail));
    for (let i = 0; i < 9; i++) {
      const x = (i * 131) % w, t = 40 + (i % 3) * 18;
      if (f.shape === 'hills') g.fillTriangle(x - 70, y, x, y - t, x + 70, y);
      else if (f.shape === 'stars') g.fillRect(x, 20 + ((i * 37) % 90), 3, 3);
      else if (f.shape === 'waves') g.fillRect(x, y + 10 + (i % 4) * 22, 48, 4);
      else if (f.shape === 'tanks') g.fillRect(x, y - 56, 30, 56).fillRect(x + 4, y - 64, 22, 8);
      else g.fillRect(x, y - t - 20, 12, t + 20).fillRect(x - 8, y - t - 20, 28, 4);
    }
  }
}
// Slanted plate centred on x, y.
export function slant(s: Phaser.Scene, x: number, y: number, w: number, h: number, color: number, alpha = 1, k = 7) {
  return s.add.graphics({ x, y }).fillStyle(color, alpha).fillTriangle(k - w / 2, -h / 2, w / 2 + k, -h / 2, w / 2 - k, h / 2)
    .fillTriangle(k - w / 2, -h / 2, w / 2 - k, h / 2, -w / 2 - k, h / 2);
}
