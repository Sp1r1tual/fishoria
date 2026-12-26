import { useEffect, type RefObject } from 'react';

import { createUnderwater } from '@/common/graphic/underwater';

/** `sceneRef` covers the screen, `waterRef` is all the water of the page. */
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
    const scene = createUnderwater(canvas);
    if (!scene) return;
    host.append(canvas);

    const isCalm = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    let frameId = 0;
    let lastTime = performance.now();

    const step = (time: number) => {
      const deltaTime = Math.min(Math.max(time - lastTime, 0) / 1000, 0.05);
      lastTime = time;
      const { top, bottom } = water.getBoundingClientRect();
      scene.draw(isCalm ? 0 : deltaTime, top, bottom);
      frameId = requestAnimationFrame(step);
    };

    const resize = new ResizeObserver(() =>
      scene.resize(host.clientWidth, host.clientHeight),
    );
    resize.observe(host);
    frameId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frameId);
      resize.disconnect();
      scene.destroy();
      canvas.remove();
    };
  }, [waterRef, sceneRef]);
};
