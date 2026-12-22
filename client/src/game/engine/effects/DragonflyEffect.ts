import { Sprite, type Container, type Texture } from 'pixi.js';

import {
  DragonflyFlight,
  type IDragonflyScene,
} from '../entities/DragonflyFlight';
import {
  createDragonflyTextures,
  DRAGONFLY_FEET,
  DRAGONFLY_KINDS,
  DRAGONFLY_LENGTH,
} from '../rendering/dragonfly-textures';
import { destroySpriteSheet } from '../rendering/sprite-sheet';

/** Length on a usual screen, px. */
const SIZE = 34;

/** A dragonfly that visits the water and rests on the tip of the rod. */
export class DragonflyEffect {
  private readonly sprite = new Sprite({
    anchor: DRAGONFLY_FEET,
    visible: false,
  });
  private readonly flight = new DragonflyFlight();
  private readonly onTouch: (x: number, y: number) => void;
  private textures: Texture[] = [];

  constructor(parent: Container, onTouch: (x: number, y: number) => void) {
    this.onTouch = onTouch;
    this.paint();
    parent.addChild(this.sprite);
  }

  /** Every new guest is of another colour. */
  private paint(): void {
    const kind =
      DRAGONFLY_KINDS[Math.floor(Math.random() * DRAGONFLY_KINDS.length)];
    const old = this.textures;
    this.textures = createDragonflyTextures(kind);
    this.sprite.texture = this.textures[0];
    if (old.length) destroySpriteSheet(old);
  }

  update(dt: number, scene: IDragonflyScene, tint: number): void {
    const { flight, sprite } = this;
    flight.update(dt, scene, this.onTouch);

    if (flight.state === 'away') {
      if (sprite.visible) {
        sprite.visible = false;
        this.paint();
      }
      return;
    }

    const scale = (SIZE / DRAGONFLY_LENGTH) * scene.scale;
    sprite.visible = true;
    sprite.texture = this.textures[flight.frame];
    sprite.position.set(flight.x, flight.y);
    // Turning around it is seen from the front for a moment.
    const side = flight.facing < 0 ? -1 : 1;
    const width = Math.max(0.25, Math.abs(flight.facing));
    sprite.scale.set(scale * side * width, scale);
    sprite.rotation = flight.pitch * side;
    sprite.tint = tint;
  }

  destroy(): void {
    this.sprite.destroy();
    destroySpriteSheet(this.textures);
  }
}
