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
