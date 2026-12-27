import { Graphics, type Container } from 'pixi.js';

const DIMPLE = { width: 6, height: 2.3 };

/** The place where the line goes under the water: it draws the surface in. */
export class HookEntity {
  private readonly dimple = new Graphics({ visible: false });

  constructor(parent: Container) {
    const { width, height } = DIMPLE;
    this.dimple
      .ellipse(0, 0, width, height)
      .fill({ color: 0x0b1a22, alpha: 0.4 })
      .ellipse(0, height * 0.5, width * 0.86, height * 0.7)
      .stroke({ color: 0xffffff, width: 1, alpha: 0.75 })
      .ellipse(0, 0, width * 1.9, height * 1.9)
      .stroke({ color: 0xffffff, width: 0.7, alpha: 0.28 })
      .circle(0, -0.4, 1.2)
      .fill({ color: 0xffffff, alpha: 0.95 });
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
