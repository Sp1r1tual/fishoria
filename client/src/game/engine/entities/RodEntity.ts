import { Container, MeshSimple, Texture } from 'pixi.js';

import { toLight } from '../rendering/effect-mesh';
import { LineRibbon, type BrightnessType } from '../rendering/LineRibbon';
import {
  createRodShadeTexture,
  createRodTexture,
  getHandleLength,
  getReelSeat,
  getRodGuides,
  ROD_HALF_WIDTH,
  ROD_LENGTH,
} from '../rendering/rod-textures';
import { createStripIndices } from '../rendering/strip';
import { LineRope } from './LineRope';

const LINE_WARN_TENSION = 0.55;
const LINE_CRITICAL_TENSION = 0.8;
/** Thinner towards the water: it goes away from the eyes. */
const LINE_WIDTH = { rod: 0.95, tip: 1.4, water: 0.8 };
const GUIDE_SAG = 0.35;
/** The tip is over the water between the shore, 1, and the float, 0. */
const TIP_OVER_WATER = 0.34;
const MAX_LINE_POINTS = 32;

/** The line shines a little even at night: its sag has to be seen. */
const towardsWhite = (tint: number): number =>
  ((tint >> 1) & 0x7f7f7f) + 0x808080;

const BLANK_PIECES = 20;
const ROWS = BLANK_PIECES + 2;
/** The butt stays under the edge of the scene when the rod leans over. */
const HIDDEN_BUTT = 1.5 * ROD_HALF_WIDTH;

const createStrip = () =>
  new MeshSimple({
    texture: Texture.EMPTY,
    vertices: new Float32Array(ROWS * 4),
    uvs: new Float32Array(ROWS * 4),
    indices: createStripIndices(ROWS),
  });

interface IRodCallbacks {
  getBrightness: BrightnessType;
  /** A drop falls off the line. */
  onDrip: (x: number, y: number, fall: number) => void;
}

export class RodEntity {
  private readonly view = new Container();
  /** A soft shade around the rod parts it from what is behind it. */
  private readonly shade = createStrip();
  private readonly mesh = createStrip();
  private readonly guideLine: LineRibbon;
  private readonly castLine: LineRibbon;
  private readonly rope: LineRope;
  private readonly getBrightness: BrightnessType;
  private rodId: string | null = null;
  private handleLength = 0;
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

  constructor(parent: Container, { getBrightness, onDrip }: IRodCallbacks) {
    this.getBrightness = getBrightness;
    this.rope = new LineRope(onDrip);
    this.castLine = new LineRibbon(this.view, MAX_LINE_POINTS);
    this.view.addChild(this.shade);
    this.guideLine = new LineRibbon(this.view, MAX_LINE_POINTS);
    this.view.addChild(this.mesh);
    parent.addChild(this.view);
  }

  setModel(rodId: string): void {
    if (rodId === this.rodId) return;
    this.rodId = rodId;
    this.handleLength = getHandleLength(rodId);
    this.linePlaces = [getReelSeat(rodId), ...getRodGuides(rodId)];
    this.guidePoints = this.linePlaces.map(() => ({ x: 0, y: 0 }));

    this.paint(this.mesh, createRodTexture(rodId));
    this.paint(this.shade, createRodShadeTexture(rodId));
  }

  private paint(strip: MeshSimple, texture: Texture): void {
    const previous = strip.texture;
    strip.texture = texture;
    if (previous !== Texture.EMPTY) previous.destroy(true);

    const uvs = strip.geometry.getBuffer('aUV');
    for (let row = 0; row < ROWS; row++) {
      const along = this.getRowPlace(row) / ROD_LENGTH;
      uvs.data.set([along, 0, along, 1], row * 4);
    }
    uvs.update();
  }

  setVisible(isVisible: boolean): void {
    this.view.visible = isVisible;
  }

  setTint(tint: number): void {
    this.mesh.tint = tint;
    this.lineLight = toLight(towardsWhite(tint));
  }

  update(
    dt: number,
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
    this.drawLine(dt);
  }

  private guidePoints: { x: number; y: number }[] = [];
  private readonly guided = Array.from({ length: MAX_LINE_POINTS }, () => ({
    x: 0,
    y: 0,
  }));
  private lineLight: [number, number, number] = [1, 1, 1];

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
    // On a small screen a rod would be thinner than the eye can follow.
    const side = (offset * Math.sqrt(this.scale) * dir) / length;
    out.x = this.baseX + dx * along + bend - dy * side;
    out.y = this.baseY + dy * along + slopeX * side;
  }

  private readonly edge = { x: 0, y: 0 };

  private bendRod(): void {
    const positions = this.mesh.geometry.getBuffer('aPosition');
    const shades = this.shade.geometry.getBuffer('aPosition');
    const { edge } = this;
    for (let row = 0; row < ROWS; row++) {
      const at = row ? this.getRowPlace(row) : -HIDDEN_BUTT;
      [-ROD_HALF_WIDTH, ROD_HALF_WIDTH].forEach((offset, i) => {
        this.placeOnRod(at, offset, edge);
        positions.data[row * 4 + i * 2] = edge.x;
        positions.data[row * 4 + i * 2 + 1] = edge.y;
      });
    }
    shades.data.set(positions.data);

    this.linePlaces.forEach(({ at, offset }, i) =>
      this.placeOnRod(at, offset, this.guidePoints[i]),
    );
  }

  private drawLine(dt: number): void {
    const danger = Math.max(
      0,
      Math.min(
        1,
        (this.tension - LINE_WARN_TENSION) /
          (LINE_CRITICAL_TENSION - LINE_WARN_TENSION),
      ),
    );
    this.guideLine.setLook(this.lineLight, danger);
    this.castLine.setLook(this.lineLight, danger);

    const width = Math.sqrt(this.scale);
    const { guidePoints, guided } = this;
    // Two points for every stretch between the rings: its end and its sag.
    let count = 0;
    guidePoints.forEach((point, i) => {
      if (i > 0) {
        const last = guidePoints[i - 1];
        const span = Math.hypot(point.x - last.x, point.y - last.y);
        const middle = guided[count++];
        middle.x = (last.x + point.x) / 2;
        middle.y =
          (last.y + point.y) / 2 + (this.lineSlack * GUIDE_SAG * span) / 2;
      }
      Object.assign(guided[count++], point);
    });
    this.guideLine.draw(
      guided.slice(0, count),
      [LINE_WIDTH.rod * width, LINE_WIDTH.rod * width],
      this.getBrightness,
    );

    this.castLine.setVisible(this.isCast);
    if (!this.isCast) {
      this.rope.clear();
      return;
    }
    this.rope.update(dt, {
      tip: guidePoints[guidePoints.length - 1],
      knot: { x: this.hookX, y: this.hookY },
      nearY: this.hookY + (this.baseY - this.hookY) * TIP_OVER_WATER,
      slack: this.lineSlack,
      scale: this.scale,
    });
    this.castLine.draw(
      this.rope.points,
      [LINE_WIDTH.tip * width, LINE_WIDTH.water * width],
      this.getBrightness,
    );
  }

  destroy(): void {
    for (const strip of [this.mesh, this.shade]) {
      const { texture, geometry } = strip;
      strip.destroy();
      geometry.destroy(true);
      if (texture !== Texture.EMPTY) texture.destroy(true);
    }
    this.guideLine.destroy();
    this.castLine.destroy();
    this.view.destroy();
  }
}
