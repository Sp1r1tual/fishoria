import { useEffect, useRef, type RefObject } from 'react';

import type { ILakeConfig } from '@/common/types';
import type { LakeView } from '@/game/engine/LakeView';

import { canBeAlive, getLook } from '@/components/UI/LiveLake/live-look';
import { isDataPrecious } from '@/common/utils/connection.util';

/** Begins to load so much before it is on the screen. */
const NEAR = '300px';
const REST_MS = 180;
const WAVE_STEP_PX = 26;
const WAVE = { min: 0.26, max: 0.6, perPx: 0.008, tap: 1 };

interface ILakeViewOptions {
  lake: ILakeConfig;
  hour: number;
  maxWidth?: number;
  className: string;
}

/** Resolves when the page itself has everything it needs. */
const waitForPage = () =>
  new Promise<void>((resolve) => {
    const rest = () =>
      'requestIdleCallback' in window
        ? requestIdleCallback(() => resolve(), { timeout: 2000 })
        : setTimeout(resolve, 300);
    if (document.readyState === 'complete') rest();
    else window.addEventListener('load', rest, { once: true });
  });

/** The start takes a moment, and a page that moves must not stumble over it. */
const waitForRest = () =>
  new Promise<void>((resolve) => {
    let timer = 0;
    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        window.removeEventListener('scroll', wait);
        resolve();
      }, REST_MS);
    };
    window.addEventListener('scroll', wait, { passive: true });
    wait();
  });

/**
 * The lake of the game itself comes over the picture in `placeRef`: the water
 * moves, the clouds go, and the cursor leaves rings. Where it cannot be drawn,
 * the picture stays.
 */
export const useLakeView = (
  placeRef: RefObject<HTMLElement | null>,
  { lake, hour, maxWidth, className }: ILakeViewOptions,
) => {
  const viewRef = useRef<LakeView | null>(null);
  const hourRef = useRef(hour);

  useEffect(() => {
    hourRef.current = hour;
    viewRef.current?.setHour(hour);
  }, [hour]);

  useEffect(() => {
    const place = placeRef.current;
    if (!place || !canBeAlive() || isDataPrecious()) return;

    let isGone = false;
    let isAsked = false;
    let isSeen = false;
    let canvas: HTMLCanvasElement | null = null;
    let last = { x: 0, y: 0 };

    const open = async () => {
      await waitForPage();
      const engine = await import('@/game/engine/LakeView');
      await waitForRest();
      if (isGone) return;
      const view = new engine.LakeView(lake, 'clear', {
        ...getLook(place, maxWidth),
        hour: hourRef.current,
      });
      viewRef.current = view;
      canvas = await view.start();
      if (!canvas) return;
      view.setHour(hourRef.current);
      view.setVisible(isSeen);
      canvas.className = className;
      place.append(canvas);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isSeen = entry.isIntersecting;
        viewRef.current?.setVisible(isSeen);
        if (!isSeen || isAsked) return;
        isAsked = true;
        open().catch((error) =>
          console.warn('[useLakeView] Only the picture is shown:', error),
        );
      },
      { rootMargin: NEAR },
    );
    observer.observe(place);

    const touch = (e: PointerEvent) => {
      if (!canvas || !isSeen) return;
      const isTap = e.type === 'pointerdown';
      const way = Math.hypot(e.clientX - last.x, e.clientY - last.y);
      if (!isTap && way < WAVE_STEP_PX) return;
      last = { x: e.clientX, y: e.clientY };

      // The canvas covers its place like a picture with `object-fit: cover`.
      const box = canvas.getBoundingClientRect();
      if (e.clientY < box.top || e.clientY > box.bottom) return;
      const scale = Math.max(
        box.width / canvas.width,
        box.height / canvas.height,
      );
      const x = (e.clientX - box.left - box.width / 2) / (canvas.width * scale);
      const y =
        (e.clientY - box.top - box.height / 2) / (canvas.height * scale);
      viewRef.current?.touch(
        x + 0.5,
        y + 0.5,
        isTap
          ? WAVE.tap
          : Math.min(WAVE.max, Math.max(WAVE.min, way * WAVE.perPx)),
      );
    };
    window.addEventListener('pointermove', touch, { passive: true });
    window.addEventListener('pointerdown', touch, { passive: true });

    return () => {
      isGone = true;
      observer.disconnect();
      window.removeEventListener('pointermove', touch);
      window.removeEventListener('pointerdown', touch);
      viewRef.current?.destroy();
      viewRef.current = null;
    };
  }, [placeRef, lake, maxWidth, className]);
};
