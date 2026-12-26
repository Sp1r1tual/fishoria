import {
  Container,
  Graphics,
  Sprite,
  Texture,
  type Application,
} from 'pixi.js';

import type { IDebugPlace, ILakeConfig } from '@/common/types';

import { FISH_SPECIES, SCENE_TIMING } from '@/common/configs/game';
import { roundTo } from '@/common/utils/round.util';
import { getDepthColor, getDepthLevels } from '@/common/utils/depth-scale.util';
import {
  getBiteChance,
  getBiteFactors,
  type IBiteConditions,
} from '@/game/domain/mechanics/bite-factors';
import {
  getDepthInArea,
  getWaterArea,
  type IWaterArea,
} from '@/game/utils/water-area';

import type { DepthSystem } from '../systems/DepthSystem';
import type { SectorSystem } from '../systems/SectorSystem';
import { getContour, smooth } from './contour';

/** How fast the map appears, in shares of a second. */
const FADE_SPEED = 5;
const MAP_SIZE = 128;
/** Thin lines between two depths of the legend. */
const LINES_BETWEEN = 4;

/** What the scene knows about the bait; its depth depends on the place. */
export interface IPlaceConditions extends Omit<
  IBiteConditions,
  'hookDepthM' | 'isOnBottom'
> {
  getBaitDepth: (groundDepthM: number) => number;
}

/**
 * The map of the depths over the water. The echo sounder shows only it, the
 * debug mode adds the squares of the fish and the one under the pointer.
 */
export class DebugLayer {
  private readonly container = new Container();
  private readonly map = new Container();
  private readonly mapSprite = new Sprite();
  private readonly mapMask = new Graphics();
  private readonly contours = new Graphics();
  private readonly grid = new Graphics();
  private readonly marker = new Graphics();
  private readonly app: Application;
  private readonly config: ILakeConfig;
  private readonly waterArea: IWaterArea;
  private depthSystem: DepthSystem;
  private sectorSystem: SectorSystem;
  private hasGrid = false;
  private targetAlpha = 0;

  constructor(
    parent: Container,
    app: Application,
    depthSystem: DepthSystem,
    sectorSystem: SectorSystem,
    config: ILakeConfig,
  ) {
    this.app = app;
    this.depthSystem = depthSystem;
    this.sectorSystem = sectorSystem;
    this.config = config;
    this.waterArea = getWaterArea(config);

    this.map.addChild(this.mapSprite, this.contours, this.grid);
    this.map.mask = this.mapMask;
    this.container.addChild(this.map, this.mapMask, this.marker);

    this.container.visible = false;
    this.container.alpha = 0;
    parent.addChild(this.container);
  }

  setVisible(isVisible: boolean, hasGrid: boolean): void {
    this.targetAlpha = isVisible ? 1 : 0;
    this.hasGrid = hasGrid;
    if (!hasGrid) this.marker.clear();

    if (isVisible) {
      this.container.visible = true;
      this.draw();
    }
  }

  setSystems(depthSystem: DepthSystem, sectorSystem: SectorSystem): void {
    this.depthSystem = depthSystem;
    this.sectorSystem = sectorSystem;
  }

  resize(): void {
    if (this.container.visible) this.draw();
  }

  update(deltaTime: number): void {
    if (!this.container.visible) return;

    const left = this.targetAlpha - this.container.alpha;
    const step = deltaTime * FADE_SPEED;
    this.container.alpha =
      Math.abs(left) < step
        ? this.targetAlpha
        : this.container.alpha + Math.sign(left) * step;
    this.container.visible = this.container.alpha > 0 || this.targetAlpha > 0;
  }

  /** Marks the square under the pointer and tells who may bite there. */
  readPlace({
    getBaitDepth,
    ...conditions
  }: IPlaceConditions): IDebugPlace | null {
    this.marker.clear();

    const { width, height, events } = this.app.renderer;
    const nx = events.pointer.x / width;
    const ny = events.pointer.y / height;
    const sector = this.sectorSystem.getSectorAt(nx, ny);
    if (!sector) return null;

    const { left, top, cellW, cellH } = this.getGridBox();
    const col = Math.floor((nx * width - left) / cellW);
    const row = Math.floor((ny * height - top) / cellH);
    this.marker
      .rect(left + col * cellW, top + row * cellH, cellW, cellH)
      .fill({ color: 0xffffff, alpha: 0.16 })
      .stroke({ color: 0xffd27a, width: 2 });

    const depthM = getDepthInArea(this.depthSystem, this.waterArea, nx, ny);
    const baitDepthM = getBaitDepth(depthM);
    const placeConditions: IBiteConditions = {
      ...conditions,
      hookDepthM: baitDepthM,
      isOnBottom: baitDepthM >= depthM - SCENE_TIMING.bottomDetectionTolerance,
    };

    const fish = sector.availabilityList.flatMap(([id, availability]) => {
      const species = FISH_SPECIES[id];
      if (!species) return [];
      const depthRange = this.sectorSystem.getConfigForSpecies(id)
        ?.preferredDepthRange ?? { min: 0, max: 100 };
      const factors = getBiteFactors(species, depthRange, placeConditions);
      const chance = getBiteChance(availability, factors);
      return [
        { speciesId: id, chance: roundTo(chance, 3), depthRange, factors },
      ];
    });

    return {
      depthM: roundTo(depthM, 1),
      baitDepthM: roundTo(baitDepthM, 1),
      fish: fish.sort((a, b) => b.chance - a.chance),
    };
  }

  destroy(): void {
    this.mapSprite.texture.destroy(true);
    this.container.destroy({ children: true });
  }

  private draw(): void {
    const depths = Array.from({ length: MAP_SIZE }, (_, row) =>
      Array.from({ length: MAP_SIZE }, (_, col) =>
        this.depthSystem.getDepthAt(col / (MAP_SIZE - 1), row / (MAP_SIZE - 1)),
      ),
    );
    const relief = smooth(depths, 6);

    this.drawMask();
    this.drawDepths(depths, relief);
    this.drawContours(relief);
    this.grid.clear();
    if (this.hasGrid) this.drawGrid();
  }

  /** The map lies on the water only. */
  private drawMask(): void {
    const { width, height } = this.app.renderer;
    const { type, points } = this.config.allowedCastArea;

    this.mapMask.clear();
    if (type === 'polygon' && points) {
      this.mapMask.poly(points.flatMap(({ x, y }) => [x * width, y * height]));
    } else {
      this.mapMask.rect(0, 0, width, height);
    }
    this.mapMask.fill(0xffffff);
  }

  /** The colour of the depth, with the slopes lit from the upper left. */
  private drawDepths(depths: number[][], relief: number[][]): void {
    const canvas = document.createElement('canvas');
    canvas.width = MAP_SIZE;
    canvas.height = MAP_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { minDepth, maxDepth } = this.config.depthMap;
    const range = Math.max(0.1, maxDepth - minDepth);
    const last = MAP_SIZE - 1;
    const image = ctx.createImageData(MAP_SIZE, MAP_SIZE);

    for (let row = 0; row < MAP_SIZE; row++) {
      for (let col = 0; col < MAP_SIZE; col++) {
        const share = (depths[row][col] - minDepth) / range;
        const slope =
          (relief[row][Math.min(last, col + 1)] -
            relief[row][Math.max(0, col - 1)] +
            relief[Math.min(last, row + 1)][col] -
            relief[Math.max(0, row - 1)][col]) /
          range;
        const light = 1 - Math.max(-0.35, Math.min(0.35, slope * 5));
        const [r, g, b] = getDepthColor(share);
        // The edges melt into the water.
        const edge =
          Math.min(last / 10, col, last - col, last - row) / (last / 10);
        image.data.set(
          [r * light, g * light, b * light, (0.68 + share * 0.18) * 255 * edge],
          (row * MAP_SIZE + col) * 4,
        );
      }
    }
    ctx.putImageData(image, 0, 0);

    const { width, height } = this.app.renderer;
    const { minY, maxY } = this.waterArea;
    const old = this.mapSprite.texture;
    this.mapSprite.texture = Texture.from(canvas);
    if (old !== Texture.EMPTY) old.destroy(true);
    this.mapSprite.position.set(0, height * minY);
    this.mapSprite.setSize(width, height * (maxY - minY));
  }

  /**
   * The lines of equal depth, as on the charts of the bottom: the strong ones
   * at the depths of the legend, the thin ones between them.
   */
  private drawContours(relief: number[][]): void {
    const { minDepth, maxDepth } = this.config.depthMap;
    const { width, height } = this.app.renderer;
    const { minY, maxY } = this.waterArea;
    const [first, second] = getDepthLevels(minDepth, maxDepth);
    const step = (second - first) / (LINES_BETWEEN + 1);
    const toX = (col: number) => (col / (MAP_SIZE - 1)) * width;
    const toY = (row: number) =>
      (minY + (row / (MAP_SIZE - 1)) * (maxY - minY)) * height;

    const drawLevels = (isStrong: boolean) => {
      for (let i = 1; minDepth + i * step < maxDepth; i++) {
        if ((i % (LINES_BETWEEN + 1) === 0) !== isStrong) continue;
        for (const [x1, y1, x2, y2] of getContour(
          relief,
          minDepth + i * step,
        )) {
          this.contours.moveTo(toX(x1), toY(y1)).lineTo(toX(x2), toY(y2));
        }
      }
    };

    this.contours.clear();
    drawLevels(false);
    this.contours.stroke({ color: 0xffffff, width: 1, alpha: 0.22 });
    drawLevels(true);
    this.contours.stroke({ color: 0xffffff, width: 1.6, alpha: 0.65 });
  }

  private getGridBox() {
    const { width, height } = this.app.renderer;
    const { minX, maxX, minY, maxY } = this.sectorSystem.getBounds();
    const cells = this.sectorSystem.getGrid();
    return {
      left: minX * width,
      top: minY * height,
      cellW: ((maxX - minX) * width) / cells.length,
      cellH: ((maxY - minY) * height) / cells[0].length,
    };
  }

  /** The squares where the fish is counted. */
  private drawGrid(): void {
    const { left, top, cellW, cellH } = this.getGridBox();

    this.sectorSystem.getGrid().forEach((column, col) => {
      column.forEach((sector, row) => {
        if (!sector) return;
        this.grid.rect(left + col * cellW, top + row * cellH, cellW, cellH);
      });
    });
    this.grid.stroke({ color: 0xffffff, width: 1, alpha: 0.09 });
  }
}
