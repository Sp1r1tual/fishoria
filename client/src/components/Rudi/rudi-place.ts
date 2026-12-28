import type { IScreenPoint, ITacklePlace } from '@/common/types';

export type SideType = 'left' | 'right';

export interface IBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface IView {
  /** What Rudi takes now: himself and his words. */
  boxes: IBox[];
  /** The width of the lake on the screen. */
  width: number;
  tackle: ITacklePlace | null;
  /** What of the page would cover him. */
  panels: IBox[];
  isFight: boolean;
}

/** How bad it is to stand on each thing: a bite is seen by the float first. */
const COST = { rig: 100, panel: 50, tip: 30, line: 20, rod: 10 };

/** Free water round the float, by the width of the screen. */
const getRoom = (width: number) => Math.min(60, Math.max(34, width * 0.045));

const isNear = ({ x, y }: IScreenPoint, box: IBox, room: number) =>
  x > box.left - room &&
  x < box.right + room &&
  y > box.top - room &&
  y < box.bottom + room;

const isOver = (a: IBox, b: IBox) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** Whether a straight line goes through a box. */
const isCrossed = (box: IBox, from: IScreenPoint, to: IScreenPoint) => {
  let start = 0;
  let end = 1;
  const clip = (at: number, step: number, min: number, max: number) => {
    if (step === 0) return at > min && at < max;
    const [near, far] = [(min - at) / step, (max - at) / step].sort(
      (a, b) => a - b,
    );
    start = Math.max(start, near);
    end = Math.min(end, far);
    return start < end;
  };
  return (
    clip(from.x, to.x - from.x, box.left, box.right) &&
    clip(from.y, to.y - from.y, box.top, box.bottom)
  );
};

const mirror = (box: IBox, width: number): IBox => ({
  ...box,
  left: width - box.right,
  right: width - box.left,
});

const getCost = (boxes: IBox[], { tackle, panels, width }: IView) => {
  const room = getRoom(width);
  const isAny = (test: (box: IBox) => boolean) => boxes.some(test);

  let cost = 0;
  if (isAny((box) => panels.some((panel) => isOver(box, panel)))) {
    cost += COST.panel;
  }
  if (!tackle) return cost;

  const { base, tip, rig } = tackle;
  if (isAny((box) => isNear(tip, box, room / 2))) cost += COST.tip;
  if (isAny((box) => isCrossed(box, base, tip))) cost += COST.rod;
  if (rig) {
    if (isAny((box) => isNear(rig, box, room))) cost += COST.rig;
    if (isAny((box) => isCrossed(box, tip, rig))) cost += COST.line;
  }
  return cost;
};

/**
 * Rudi stays while he is in nobody's way, and goes only to a better place.
 * In a fight all eyes are on the fish: he moves only if he hides it.
 */
export const chooseSide = (side: SideType, view: IView): SideType => {
  const here = getCost(view.boxes, view);
  if (here < (view.isFight ? COST.rig : 1)) return side;

  const there = getCost(
    view.boxes.map((box) => mirror(box, view.width)),
    view,
  );
  if (there >= here) return side;
  return side === 'right' ? 'left' : 'right';
};
