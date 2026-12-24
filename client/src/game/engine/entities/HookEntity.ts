import { Container, Graphics, Text, TextStyle } from 'pixi.js';

interface IHookRenderState {
  x: number;
  y: number;
  baitName: string;
  isCast: boolean;
  phase: string;
  groundDepthM: number;
  scale?: number;
  rigType?: string;
  currentDepthM?: number;
  debugActive?: boolean;
  escapeProgress?: number;
  isSmall?: boolean;
}

/** The end of the line on the water; the float is drawn by FloatEntity. */
export class HookEntity {
  private container: Container;
  private gfx: Graphics;
  private baitLabel: Text;
  private debugDepthLabel: Text;
  private debugEscapeLabel: Text;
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
    this.debugDepthLabel = new Text({
      text: '',
      style: new TextStyle({
        fontSize: 11,
        fill: 0xffff00,
        fontWeight: 'bold',
      }),
    });
    this.debugEscapeLabel = new Text({
      text: '',
      style: new TextStyle({ fontSize: 11, fill: 0xff4444, fontWeight: '900' }),
    });
    this.baitLabel.anchor.set(0.5, 1.5);
    this.debugDepthLabel.anchor.set(-0.5, 0.5);
    this.debugEscapeLabel.anchor.set(0.5, 4.5);
    this.container.addChild(this.gfx);
    this.container.addChild(this.baitLabel);
    this.container.addChild(this.debugDepthLabel);
    this.container.addChild(this.debugEscapeLabel);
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
      groundDepthM,
      scale = 1.0,
      rigType = 'float',
      currentDepthM = 0.0,
      debugActive = false,
      escapeProgress = 0,
      isSmall = false,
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

    if (debugActive && isCast) {
      const targetSize = isSmall ? 9 : 11;
      if (this.debugDepthLabel.style.fontSize !== targetSize) {
        this.debugDepthLabel.style.fontSize = targetSize;
      }
      if (this.debugEscapeLabel.style.fontSize !== targetSize) {
        this.debugEscapeLabel.style.fontSize = targetSize;
      }

      if (phase === 'waiting' || phase === 'bite') {
        this.debugDepthLabel.visible = true;
        this.debugDepthLabel.text = `${currentDepthM.toFixed(2)}m / ${groundDepthM.toFixed(2)}m`;
      } else {
        this.debugDepthLabel.visible = false;
      }

      if (phase === 'reeling' && escapeProgress > 0) {
        this.debugEscapeLabel.visible = true;
        this.debugEscapeLabel.text = `ESCAPE: ${escapeProgress.toFixed(1)}%`;
      } else {
        this.debugEscapeLabel.visible = false;
      }
    } else {
      this.debugDepthLabel.visible = false;
      this.debugEscapeLabel.visible = false;
    }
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
