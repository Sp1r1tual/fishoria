import { Container, Graphics } from 'pixi.js';

import {
  PredatorHunt,
  type IHuntScene,
  type SplashHandlerType,
} from '../entities/PredatorHunt';

const BACK = 0x5d7480;
const BELLY = 0xe9f2f4;

/** A predator strikes at the fry somewhere on the lake: only for the eye. */
export class PredatorEffect {
  private readonly hunt = new PredatorHunt();
  private readonly gfx = new Graphics();
  private readonly onSplash: SplashHandlerType;

  constructor(parent: Container, onSplash: SplashHandlerType) {
    this.onSplash = onSplash;
    parent.addChild(this.gfx);
  }

  update(dt: number, scene: IHuntScene, tint: number): void {
    const hadFry = this.hunt.fry.length > 0;
    this.hunt.update(dt, scene, this.onSplash);
    if (!hadFry && this.hunt.fry.length === 0) return;

    this.gfx.clear();
    this.gfx.tint = tint;
    for (const { x, y, vx, vy, size } of this.hunt.fry) {
      // A silver sliver that points where it flies.
      const speed = Math.hypot(vx, vy) || 1;
      const [dx, dy] = [(vx / speed) * size, (vy / speed) * size];
      const [nx, ny] = [-dy * 0.3, dx * 0.3];
      this.gfx
        .poly([x + dx, y + dy, x + nx, y + ny, x - dx, y - dy, x - nx, y - ny])
        .fill({ color: BELLY, alpha: 0.9 })
        .moveTo(x + dx, y + dy)
        .lineTo(x - dx, y - dy)
        .stroke({ color: BACK, width: size * 0.22, alpha: 0.8 });
    }
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
