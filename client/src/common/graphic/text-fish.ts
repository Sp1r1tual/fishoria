import type { IFishVisualState } from '@/common/types';

const SMALL_WIDTH = 640;
/** It comes from here and is gone by here, in px from the text. */
const AWAY = 90;
const LEAVING_SPEED = 2.6;

export const createTextFish = () => {
  const fish: IFishVisualState = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    t: 0,
    opacity: 0,
  };
  const target = { x: 0, y: 0 };
  let isFollowing = false;

  const placeOutside = (x: number, y: number, w: number, h: number) => {
    const nearest = Math.min(x, w - x, y, h - y);
    if (nearest === x) Object.assign(fish, { x: -AWAY, y });
    else if (nearest === w - x) Object.assign(fish, { x: w + AWAY, y });
    else if (nearest === y) Object.assign(fish, { x, y: -AWAY });
    else Object.assign(fish, { x, y: h + AWAY });

    fish.vx = (x - fish.x) * 0.02;
    fish.vy = (y - fish.y) * 0.02;
    fish.angle = Math.atan2(fish.vy, fish.vx);
  };

  return {
    fish: fish as Readonly<IFishVisualState>,

    isVisible: () => isFollowing || fish.opacity > 0.01,

    call(x: number, y: number, width: number, height: number) {
      if (fish.opacity < 0.05) placeOutside(x, y, width, height);
      Object.assign(target, { x, y });
      isFollowing = true;
    },

    moveTarget(x: number, y: number) {
      Object.assign(target, { x, y });
    },

    leave() {
      isFollowing = false;
    },

    update(deltaTime: number, width: number) {
      const timeScale = deltaTime * 60;
      const isSmall = width < SMALL_WIDTH;
      fish.t += deltaTime;

      if (isFollowing) {
        fish.opacity = Math.min(1, fish.opacity + 0.03 * timeScale);
        const dx = target.x - fish.x;
        const dy = target.y - fish.y;
        const distance = Math.hypot(dx, dy);

        if (distance > 2) {
          const speed =
            (isSmall ? 2.2 : 3.5) *
            Math.min(1, distance / (isSmall ? 70 : 120));
          const ux = dx / distance;
          const uy = dy / distance;
          const wobble =
            Math.sin(fish.t * (isSmall ? 3 : 2.5)) *
            (isSmall ? 0.4 : 0.6) *
            Math.min(1, distance / 80);

          const steer = Math.min(1, (isSmall ? 0.07 : 0.1) * timeScale);
          fish.vx += (ux * speed - uy * wobble - fish.vx) * steer;
          fish.vy += (uy * speed + ux * wobble - fish.vy) * steer;
        } else {
          const friction = Math.pow(0.75, timeScale);
          fish.vx *= friction;
          fish.vy *= friction;
        }
      } else {
        // It swims on the way it looked and melts in the water.
        fish.opacity = Math.max(0, fish.opacity - 0.018 * timeScale);
        const steer = Math.min(1, 0.05 * timeScale);
        fish.vx += (Math.cos(fish.angle) * LEAVING_SPEED - fish.vx) * steer;
        fish.vy += (Math.sin(fish.angle) * LEAVING_SPEED - fish.vy) * steer;
      }

      fish.x += fish.vx * timeScale;
      fish.y += fish.vy * timeScale;

      if (Math.hypot(fish.vx, fish.vy) > 0.15) {
        const turn =
          ((Math.atan2(fish.vy, fish.vx) - fish.angle + Math.PI * 3) %
            (Math.PI * 2)) -
          Math.PI;
        fish.angle += turn * Math.min(1, (isSmall ? 0.14 : 0.2) * timeScale);
        fish.angle = ((fish.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      }
    },
  };
};
