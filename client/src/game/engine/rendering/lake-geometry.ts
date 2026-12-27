import { Geometry } from 'pixi.js';

import type { ILakeConfig, IVec2 } from '@/common/types';

/** What is under each other at one place of the shore, in shares of the picture. */
interface IColumn {
  x: number;
  /** The top of the shore here, and the highest one of the places around. */
  skyline: number;
  clearSky: number;
  waterTop: number;
  waterBottom: number;
}

/** The casting area stops a little short of the edges of the picture. */
const EDGE = 0.02;

/** The clouds come to their full speed so high over the shore. */
const CALM_BAND = 0.09;
/** Treetops have gaps with the sky in them: it goes on under the line. */
const TREETOPS = 0.07;
/** The shore goes on under the edge of the water: else a gap is seen. */
const OVERLAP = 0.002;
/** So far from a shore its water comes to life: the far one looks flatter. */
const SHALLOWS = { far: 0.045, near: 0.07 };

function getWaterOutline({
  allowedCastArea,
  environment,
}: ILakeConfig): IVec2[] {
  if (allowedCastArea.type === 'polygon' && allowedCastArea.points) {
    return allowedCastArea.points.map(({ x, y }) => ({
      x: x <= EDGE ? 0 : x >= 1 - EDGE ? 1 : x,
      y,
    }));
  }
  const top = environment.waterBoundaryY;
  return [
    { x: 0, y: top },
    { x: 1, y: top },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
}

/** Where a plumb line enters the water and where it leaves it. */
function getWaterSpan(outline: IVec2[], place: number): [number, number] {
  const x = Math.max(1e-4, Math.min(1 - 1e-4, place));
  const crossings = outline.flatMap((a, i) => {
    const b = outline[(i + 1) % outline.length];
    if (a.x === b.x || (x - a.x) * (x - b.x) > 0) return [];
    return [a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)];
  });
  return [Math.min(...crossings), Math.max(...crossings)];
}

const BANK_PLACES = 17;

/** The line of the near shore from left to right, 1 where there is none. */
export function getNearBank(config: ILakeConfig): number[] {
  const outline = getWaterOutline(config);
  return Array.from(
    { length: BANK_PLACES },
    (_, i) => getWaterSpan(outline, i / (BANK_PLACES - 1))[1],
  );
}

function getColumns(config: ILakeConfig): IColumn[] {
  const outline = getWaterOutline(config);
  const { skyline } = config.environment.sky;
  const last = skyline.length - 1;
  const around = skyline.map((_, i) =>
    Math.min(...skyline.slice(Math.max(0, i - 1), i + 2)),
  );
  const read = (heights: readonly number[], x: number) => {
    const left = Math.min(last - 1, Math.floor(x * last));
    return (
      heights[left] + (heights[left + 1] - heights[left]) * (x * last - left)
    );
  };

  const places = [
    ...skyline.map((_, i) => i / last),
    ...outline.map(({ x }) => x),
  ];
  return [...new Set(places)]
    .sort((a, b) => a - b)
    .map((x) => {
      const [waterTop, waterBottom] = getWaterSpan(outline, x);
      return {
        x,
        skyline: read(skyline, x),
        clearSky: read(around, x),
        waterTop,
        waterBottom,
      };
    });
}

interface IStrip {
  /** Points from top to bottom, the same number of them in every column. */
  points: number[][][];
}

/** Joins the points of neighbour columns: `skips` are the rows left empty. */
function createIndices({ points }: IStrip, skips: number[] = []): Uint32Array {
  const rows = points[0].length;
  const indices: number[] = [];
  for (let column = 0; column < points.length - 1; column++) {
    for (let row = 0; row < rows - 1; row++) {
      if (skips.includes(row)) continue;
      const a = column * rows + row;
      const b = a + rows;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return new Uint32Array(indices);
}

/** The picture is cut in two, so that nothing is drawn twice under the water. */
export function createLakeGeometry(config: ILakeConfig): {
  water: Geometry;
  shore: Geometry;
} {
  const columns = getColumns(config);

  // After the place: 0 at the shore, 1 where the water is free.
  const water: IStrip = {
    points: columns.map(({ x, waterTop, waterBottom }) => [
      [x, waterTop, 0],
      [x, waterTop + SHALLOWS.far, 1],
      [x, waterBottom - SHALLOWS.near, 1],
      // The water goes on under the edge of the screen.
      [x, waterBottom, waterBottom < 1 ? 0 : 1],
    ]),
  };
  // After the place: how freely the clouds move and how much of the sky is seen.
  const shore: IStrip = {
    points: columns.map(({ x, skyline, clearSky, waterTop, waterBottom }) => [
      [x, 0, 1, 1],
      [x, Math.max(0, clearSky - CALM_BAND), 1, 1],
      [x, clearSky, 0, 1],
      [x, skyline, 0, 1],
      [x, Math.min(skyline + TREETOPS, waterTop), 0, 0],
      [x, waterTop + OVERLAP, 0, 0],
      [x, Math.min(1, waterBottom - OVERLAP), 0, 0],
      [x, 1, 0, 0],
    ]),
  };
  const WATER_ROW = 5;

  return {
    water: new Geometry({
      attributes: {
        aPosition: new Float32Array(
          water.points.flat().flatMap(([x, y]) => [x, y]),
        ),
        aDeep: new Float32Array(water.points.flat().map(([, , deep]) => deep)),
      },
      indexBuffer: createIndices(water),
    }),
    shore: new Geometry({
      attributes: {
        aPosition: new Float32Array(
          shore.points.flat().flatMap(([x, y]) => [x, y]),
        ),
        aSky: new Float32Array(
          shore.points.flat().flatMap(([, , freedom, sky]) => [freedom, sky]),
        ),
      },
      indexBuffer: createIndices(shore, [WATER_ROW]),
    }),
  };
}
