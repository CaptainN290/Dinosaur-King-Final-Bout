import Phaser from 'phaser';
export const FONT = '"Press Start 2P"';
export function text(s: Phaser.Scene, x: number, y: number, t: string, size = 8, color = '#fff1c9') {
  return s.add.text(Math.round(x), Math.round(y), t, { fontFamily: FONT, fontSize: `${size}px`, color, align: 'center',
    stroke: '#23050a', strokeThickness: size > 8 ? 4 : 2, lineSpacing: 4, wordWrap: { width: s.scale.width - 16 } }).setOrigin(0.5);
}
// Maroon field with stepped orange teeth along the top and bottom.
export function backdrop(s: Phaser.Scene, fill = true) {
  const { width: w, height: h } = s.scale.gameSize, g = s.add.graphics();
  if (fill) g.fillStyle(0x6b1020).fillRect(0, 0, w, h);
  g.fillStyle(0xf07d18).fillRect(0, 0, w, 4).fillRect(0, h - 4, w, 4);
  for (let x = 0; x < w; x += 18) [18, 12, 6].forEach((tw, i) => {
    g.fillRect(x + (18 - tw) / 2, 4 + i * 3, tw, 3).fillRect(x + (18 - tw) / 2, h - 7 - i * 3, tw, 3);
  });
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
  backdrop(s, false);
}
