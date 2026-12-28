import { useEffect, type RefObject } from 'react';

import { createUnderwater } from '@/common/graphic/underwater';
import { isMotionReduced } from '@/common/utils/a11y.util';

/** How many screens high the scene is: `.scene` in the styles. */
const SCENE_SCREENS = 1.6;

/**
 * `waterRef` is all the water of the page, `sceneRef` is its part around the
 * screen. The scene lies on the page and scrolls with it: on a canvas fixed to
 * the screen the fish would be late for the page and slide over it.
 */
export const useUnderwater = (
  waterRef: RefObject<HTMLElement | null>,
  sceneRef: RefObject<HTMLElement | null>,
) => {
  useEffect(() => {
    const water = waterRef.current;
    const host = sceneRef.current;
    if (!water || !host) return;

    // Made here and not in the markup: once destroyed, it cannot draw again.
    const canvas = document.createElement('canvas');
    let scene = createUnderwater(canvas);
    if (!scene) return;
    host.append(canvas);

    // The system may take the graphics away, on a phone in the background for
    // one. Everything on the card is gone then, and the scene is made anew.
    const resize = () => {
      const height = host.clientHeight;
      scene?.resize(host.clientWidth, height, height / SCENE_SCREENS);
    };
    const lose = (e: Event) => {
      e.preventDefault();
      scene = null;
    };
    const restore = () => {
      scene = createUnderwater(canvas);
      resize();
    };
    canvas.addEventListener('webglcontextlost', lose);
    canvas.addEventListener('webglcontextrestored', restore);

    const isCalm = isMotionReduced();
    let frameId = 0;
    let lastTime = performance.now();
    let sceneTop = NaN;
    let end = Infinity;

    const step = (time: number) => {
      const deltaTime = Math.min(Math.max(time - lastTime, 0) / 1000, 0.05);
      lastTime = time;

      const { top, height } = water.getBoundingClientRect();
      frameId = requestAnimationFrame(step);
      if (top >= window.innerHeight) return;

      const spare = (host.clientHeight - window.innerHeight) / 2;
      const middle = Math.round(-top - spare);
      if (!(Math.abs(middle - sceneTop) < spare / 3)) {
        sceneTop = middle;
        host.style.transform = `translateY(${sceneTop}px)`;
      }

      scene?.draw(isCalm ? 0 : deltaTime, {
        surface: -sceneTop,
        end: end - sceneTop,
        bottom: height - sceneTop,
      });
    };

    const size = new ResizeObserver(resize);
    size.observe(host);

    const landscape =
      water.parentElement?.querySelector<HTMLElement>('[data-over-water]');
    const layout = new ResizeObserver(() => {
      end = landscape
        ? landscape.getBoundingClientRect().top -
          water.getBoundingClientRect().top
        : Infinity;
    });
    layout.observe(water);
    frameId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frameId);
      size.disconnect();
      layout.disconnect();
      canvas.removeEventListener('webglcontextlost', lose);
      canvas.removeEventListener('webglcontextrestored', restore);
      scene?.destroy();
      canvas.remove();
    };
  }, [waterRef, sceneRef]);
};
