import { Container, Graphics, Text, TextStyle } from 'pixi.js';

interface IHookRenderState {
  x: number;
  y: number;
  baitName: string;
  isCast: boolean;
  phase: string;
  scale?: number;
  rigType?: string;
}

/** The end of the line on the water; the float is drawn by FloatEntity. */
export class HookEntity {
  private container: Container;
  private gfx: Graphics;
  private baitLabel: Text;
  x = 0;
  y = 0;
  baitName = 'Worm';
  isCast = false;
  scale = 1.0;
  rigType = 'float';

  constructor(parent: Container) {
    this.container = new Container();
    this.gfx = new Graphics();
    this.baitLabel = new Text({
      text: '',
      style: new TextStyle({ fontSize: 10, fill: 0xffffff }),
    });
    this.baitLabel.anchor.set(0.5, 1.5);
    this.container.addChild(this.gfx);
    this.container.addChild(this.baitLabel);
    parent.addChild(this.container);
    this.container.visible = false;
  }

  update(state: IHookRenderState): void {
    const {
      x,
      y,
      baitName,
      isCast,
      phase,
      scale = 1.0,
      rigType = 'float',
    } = state;

    this.x = x;
    this.y = y;
    this.baitName = baitName;
    this.isCast = isCast;
    this.scale = scale;
    this.rigType = rigType;
    this.container.visible = isCast;
    this.baitLabel.visible = false;
    this.container.x = x;
    this.container.y = y;
    this.drawHook(phase);
  }

  private drawHook(phase: string): void {
    this.gfx.clear();

    if (
      this.isCast &&
      this.rigType === 'feeder' &&
      phase !== 'reeling' &&
      phase !== 'caught' &&
      phase !== 'broken'
    ) {
      this.gfx.circle(0, 0, 3.5 * this.scale);
      this.gfx.fill({ color: 0xffffff });
      this.gfx.circle(-1 * this.scale, -1 * this.scale, 1.2 * this.scale);
      this.gfx.fill({ color: 0xcccccc, alpha: 0.6 });
    }

    if (
      this.isCast &&
      this.rigType === 'spinning' &&
      phase !== 'caught' &&
      phase !== 'broken'
    ) {
      const depthOffset = 0;

      this.gfx.circle(0, depthOffset, 3 * this.scale);
      this.gfx.fill({ color: 0xcccccc, alpha: 0.8 });
      this.gfx.stroke({ width: 0.5 * this.scale, color: 0xffffff });
    }

    if (phase === 'reeling' || phase === 'caught') {
      this.gfx.circle(0, 0, 3 * this.scale);
      this.gfx.fill({ color: 0xffffff, alpha: 1.0 });
      this.gfx.stroke({ width: 1 * this.scale, color: 0xaaaaaa });
    } else if (!this.isCast) {
      if (this.rigType === 'feeder') {
        this.gfx.circle(0, 0, 3 * this.scale);
        this.gfx.fill({ color: 0xdddddd });
        this.gfx.stroke({ width: 0.5 * this.scale, color: 0x999999 });
      } else {
        this.gfx.circle(0, 0, 4.5 * this.scale);
        this.gfx.fill({ color: 0xffffff });
        this.gfx.stroke({ width: 0.5 * this.scale, color: 0x999999 });

        this.gfx.moveTo(0, 4.5 * this.scale);
        this.gfx.lineTo(0, 10 * this.scale);
        this.gfx.arc(
          5 * this.scale,
          10 * this.scale,
          5 * this.scale,
          Math.PI,
          0,
        );
        this.gfx.stroke({ width: 1.5 * this.scale, color: 0xc0c0c0 });
      }
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
