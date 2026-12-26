export interface IFishBody {
  /** From the head to the tail, in lengths of the straight fish. */
  x: number[];
  /** How much nearer to the eye this place is, in the same units. */
  near: number[];
  /** The sine of the turn away from the eye. */
  turn: number[];
}

const WAVE = 4.6;
/** The head sways around this place. */
const PIVOT = 0.32;

/**
 * A fish bends sideways. It is seen from the side here, so its tail gets
 * shorter and longer rather than goes up and down.
 */
export const bendFish = (
  segments: number,
  phase: number,
  strength: number,
): IFishBody => {
  const body: IFishBody = { x: [0], near: [0], turn: [] };
  const step = 1 / segments;

  for (let i = 0; i <= segments; i++) {
    const place = i * step;
    const slope =
      (0.09 + 0.86 * place ** 1.7) * strength * Math.cos(place * WAVE - phase);
    body.turn.push(Math.sin(slope));
    if (i === segments) break;
    body.x.push(body.x[i] + Math.cos(slope) * step);
    body.near.push(body.near[i] + Math.sin(slope) * step);
  }

  const pivot = Math.round(PIVOT * segments);
  const [pivotX, pivotNear] = [body.x[pivot], body.near[pivot]];
  body.x = body.x.map((x) => x - pivotX);
  body.near = body.near.map((near) => near - pivotNear);
  return body;
};
