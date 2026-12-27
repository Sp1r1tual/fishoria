import { Graphics, type Container } from 'pixi.js';

const DIMPLE = { width: 6, height: 2.1 };

/** The place where the line goes under the water: it draws the surface in. */
export class HookEntity {
  private readonly dimple = new Graphics({ visible: false });

  constructor(parent: Container) {
    const { width, height } = DIMPLE;
    // Soft shade from thin layers: the water has no outlines.
    for (let i = 5; i > 0; i--) {
      this.dimple
        .ellipse(0, 0, (width * i) / 5, (height * i) / 5)
        .fill({ color: 0x0b1a22, alpha: 0.13 });
    }
    // Only the near edge catches the light.
    for (const [reach, alpha] of [
      [0.75, 0.3],
      [0.5, 0.35],
    ]) {
      this.dimple
        .moveTo(-width * reach, height * 0.62)
        .quadraticCurveTo(0, height * 1.25, width * reach, height * 0.62)
        .stroke({ color: 0xffffff, width: 0.7, alpha, cap: 'round' });
    }
    parent.addChild(this.dimple);
  }

  update(
    place: { x: number; y: number; scale: number } | null,
    tint: number,
  ): void {
    this.dimple.visible = place !== null;
    if (!place) return;
    this.dimple.position.set(place.x, place.y);
    this.dimple.scale.set(place.scale);
    this.dimple.tint = tint;
  }

  destroy(): void {
    this.dimple.destroy();
  }
}
