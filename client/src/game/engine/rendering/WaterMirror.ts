import { Container, Matrix, RenderTexture, type Renderer } from 'pixi.js';

/** Less than the screen has: the waves blur all of it anyway. */
const RESOLUTION = 1;

const isSeen = ({ visible, alpha, children }: Container): boolean =>
  visible && alpha > 0 && (children.length === 0 || children.some(isSeen));

/**
 * Everything that is seen in the water and moves with its waves: reflections
 * and the fish under them. It is drawn before the frame, not in the middle of
 * it: a phone would have to save and load the whole screen twice.
 */
export class WaterMirror {
  readonly underwater = new Container();
  readonly reflections = new Container();
  private readonly root = new Container();
  private readonly texture = RenderTexture.create({ width: 1, height: 1 });
  private readonly transform = new Matrix();

  constructor() {
    for (const layer of [this.underwater, this.reflections]) {
      // Without children it is a leaf, and a leaf is seen.
      layer.addChild(new Container({ visible: false }));
      this.root.addChild(layer);
    }
  }

  get source() {
    return this.texture.source;
  }

  resize(width: number, height: number, top: number): void {
    this.texture.resize(width, Math.max(1, height - top), RESOLUTION);
    this.transform.set(1, 0, 0, 1, 0, -top);
  }

  /** Returns whether there is anything to see. */
  draw(renderer: Renderer): boolean {
    if (!isSeen(this.root)) return false;
    renderer.render({
      container: this.root,
      target: this.texture,
      clearColor: [0, 0, 0, 0],
      transform: this.transform,
    });
    return true;
  }

  destroy(): void {
    this.root.destroy({ children: true });
    this.texture.destroy(true);
  }
}
