import { Container, Graphics, MeshSimple, Texture } from 'pixi.js';

import {
  createRodTexture,
  getHandleLength,
  getReelSeat,
  getRodGuides,
  ROD_HALF_WIDTH,
  ROD_LENGTH,
} from '../rendering/rod-textures';
import { createStripIndices } from '../rendering/strip';

/** The line reddens from the first tension to the second, not at once. */
const LINE_WARN_TENSION = 0.55;
const LINE_CRITICAL_TENSION = 0.8;
/** Lighter than dark water and darker than light water: seen on both. */
const LINE_COLOR = 0x86;

/** Grey to red: 0x868686 to 0xff0000. */
const getLineColor = (danger: number): number => {
  const red = Math.round(LINE_COLOR + (0xff - LINE_COLOR) * danger);
  const rest = Math.round(LINE_COLOR * (1 - danger));
  return (red << 16) | (rest << 8) | rest;
};

/** The handle stays straight, the blank bends in this many pieces. */
const BLANK_PIECES = 20;
const ROWS = BLANK_PIECES + 2;

export class RodEntity {
  /** The picture of the rod on a strip that bends with it. */
  private readonly mesh = new MeshSimple({
    texture: Texture.EMPTY,
    vertices: new Float32Array(ROWS * 4),
    uvs: new Float32Array(ROWS * 4),
    indices: createStripIndices(ROWS),
  });
  private lineGfx: Graphics;
  private rodId: string | null = null;
  private handleLength = 0;
  /** Where the line touches the rod: the reel seat, then the guides. */
  private linePlaces: { at: number; offset: number }[] = [];

  baseX = 80;
  baseY = 0;
  hookX = 400;
  hookY = 300;
  aimX = 400;
  aimY = 300;
  tension = 0;
  lineSlack = 0;
  isCast = false;
  scale = 1.0;

  constructor(parent: Container) {
    this.lineGfx = new Graphics();
    parent.addChild(this.lineGfx);
    parent.addChild(this.mesh);
  }

  /** Every rod of the shop looks its own way. */
  setModel(rodId: string): void {
    if (rodId === this.rodId) return;
    this.rodId = rodId;
    this.handleLength = getHandleLength(rodId);
    this.linePlaces = [getReelSeat(rodId), ...getRodGuides(rodId)];
    this.guidePoints = this.linePlaces.map(() => ({ x: 0, y: 0 }));

    const previous = this.mesh.texture;
    this.mesh.texture = createRodTexture(rodId);
    if (previous !== Texture.EMPTY) previous.destroy(true);

    const uvs = this.mesh.geometry.getBuffer('aUV');
    for (let row = 0; row < ROWS; row++) {
      const along = this.getRowPlace(row) / ROD_LENGTH;
      uvs.data.set([along, 0, along, 1], row * 4);
    }
    uvs.update();
  }

  setVisible(visible: boolean): void {
    this.mesh.visible = visible;
    this.lineGfx.visible = visible;
  }

  /** Light of the scene. The line keeps its colour: it must stay visible. */
  setTint(tint: number): void {
    this.mesh.tint = tint;
  }

  update(
    baseX: number,
    baseY: number,
    aimX: number,
    aimY: number,
    lineX: number,
    lineY: number,
    rodTension: number,
    lineSlack: number,
    isCast: boolean = true,
    scale: number = 1.0,
  ): void {
    this.baseX = baseX;
    this.baseY = baseY;
    this.aimX = aimX;
    this.aimY = aimY;
    this.hookX = lineX;
    this.hookY = lineY;
    this.tension = rodTension;
    this.lineSlack = lineSlack;
    this.isCast = isCast;
    this.scale = scale;

    if (!this.rodId) return;
    this.bendRod();
    this.drawLine();
  }

  private guidePoints: { x: number; y: number }[] = [];
  private internalPoints: { x: number; y: number }[] = [];

  public get tipX(): number {
    const dx = this.aimX - this.baseX;
    const lean = Math.min(Math.abs(dx) * 0.1, 40 * this.scale);
    const dir = dx > 0 ? 1 : -1;
    const flex = this.tension * 70 * this.scale;
    return this.baseX + lean * dir + dir * flex;
  }

  public get tipY(): number {
    const length = 280 * this.scale;
    const dy = this.aimY - this.baseY;
    const vOffset = Math.max(-40, Math.min(40, dy * 0.05)) * this.scale;
    return this.baseY - length + this.tension * 80 * this.scale + vOffset;
  }

  private getRowPlace(row: number): number {
    if (row === 0) return 0;
    const blank = ROD_LENGTH - this.handleLength;
    return this.handleLength + (blank * (row - 1)) / BLANK_PIECES;
  }

  /**
   * Point of the bent rod: `at` goes along it, `offset` to the side of the
   * guides, which look where the angler does.
   */
  private placeOnRod(
    at: number,
    offset: number,
    out: { x: number; y: number },
  ): void {
    const dir = this.aimX >= this.baseX ? 1 : -1;
    const dx = this.tipX - this.baseX;
    const dy = this.tipY - this.baseY;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const handle = (this.handleLength * this.scale) / dist;

    let along: number;
    let bend = 0;
    let bendSlope = 0;
    if (at <= this.handleLength) {
      along = (at / this.handleLength) * handle;
    } else {
      const t = (at - this.handleLength) / (ROD_LENGTH - this.handleLength);
      const pull = this.tension * 85 * this.scale * dir;
      along = handle + (1 - handle) * t;
      bend = Math.pow(t, 4) * pull;
      bendSlope = (4 * Math.pow(t, 3) * pull) / (1 - handle);
    }

    const slopeX = dx + bendSlope;
    const length = Math.sqrt(slopeX * slopeX + dy * dy) || 1;
    const side = (offset * this.scale * dir) / length;
    out.x = this.baseX + dx * along + bend - dy * side;
    out.y = this.baseY + dy * along + slopeX * side;
  }

  private readonly edge = { x: 0, y: 0 };

  private bendRod(): void {
    const positions = this.mesh.geometry.getBuffer('aPosition');
    const { edge } = this;
    for (let row = 0; row < ROWS; row++) {
      const at = this.getRowPlace(row);
      [-ROD_HALF_WIDTH, ROD_HALF_WIDTH].forEach((offset, i) => {
        this.placeOnRod(at, offset, edge);
        positions.data[row * 4 + i * 2] = edge.x;
        positions.data[row * 4 + i * 2 + 1] = edge.y;
      });
    }

    this.linePlaces.forEach(({ at, offset }, i) =>
      this.placeOnRod(at, offset, this.guidePoints[i]),
    );
  }

  private drawLine(): void {
    this.lineGfx.clear();
    const danger = Math.max(
      0,
      Math.min(
        1,
        (this.tension - LINE_WARN_TENSION) /
          (LINE_CRITICAL_TENSION - LINE_WARN_TENSION),
      ),
    );
    const color = getLineColor(danger);

    this.lineGfx.moveTo(this.guidePoints[0].x, this.guidePoints[0].y);

    for (let i = 1; i < this.guidePoints.length; i++) {
      const p1 = this.guidePoints[i - 1];
      const p2 = this.guidePoints[i];
      const mx = (p1.x + p2.x) / 2;
      const span = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const my = (p1.y + p2.y) / 2 + this.lineSlack * 0.35 * span;
      this.lineGfx.quadraticCurveTo(mx, my, p2.x, p2.y);
    }

    if (this.isCast) {
      const tip = this.guidePoints[this.guidePoints.length - 1];
      const dx = this.hookX - tip.x;
      const dy = this.hookY - tip.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 1) {
        const finalSlack = this.lineSlack * 90 * this.scale;

        this.lineGfx.moveTo(tip.x, tip.y);

        const segments = 12;
        while (this.internalPoints.length < segments) {
          this.internalPoints.push({ x: 0, y: 0 });
        }

        for (let i = 1; i <= segments; i++) {
          const t = i / segments;
          let px = tip.x + dx * t;
          let py = tip.y + dy * t;
          const sag = Math.sin(t * Math.PI) * finalSlack;

          let nx = -dy / dist;
          let ny = dx / dist;
          if (ny < 0) {
            nx = -nx;
            ny = -ny;
          }

          px += nx * sag;
          py += ny * sag;

          const p = this.internalPoints[i - 1];
          p.x = px;
          p.y = py;
        }

        for (let i = 1; i < segments; i++) {
          const p0 = this.internalPoints[i - 1];
          const p1 = this.internalPoints[i];
          const mx = (p0.x + p1.x) / 2;
          const my = (p0.y + p1.y) / 2;
          this.lineGfx.quadraticCurveTo(p0.x, p0.y, mx, my);
        }
        this.lineGfx.lineTo(this.hookX, this.hookY);
      }
    }

    const baseWidth = 1.2;
    const lineWidth = baseWidth * this.scale;
    const finalAlpha = 0.85 + 0.1 * danger;

    this.lineGfx.stroke({
      width: lineWidth,
      color,
      alpha: finalAlpha,
      cap: 'round',
      join: 'round',
    });
  }

  destroy(): void {
    const { texture, geometry } = this.mesh;
    this.mesh.destroy();
    geometry.destroy(true);
    if (texture !== Texture.EMPTY) texture.destroy(true);
    this.lineGfx.destroy();
  }
}
