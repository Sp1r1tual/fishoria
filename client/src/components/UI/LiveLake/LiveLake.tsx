import { useEffect, useRef } from 'react';

import type { ILakeConfig } from '@/common/types';
import type { ILakeViewLook, LakeView } from '@/game/engine/LakeView';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { TimeManager } from '@/game/managers/TimeManager';

import styles from './LiveLake.module.css';

/** Of the pictures of the lakes. */
const ASPECT = 1.5;
/** Pixels are drawn up to this density and this width, more is not seen. */
const MAX_DENSITY = 1.5;
const MAX_WIDTH = 1700;
/** A small view is drawn bigger than it is shown, with a bolder rain. */
const SMALL_LOOK: ILakeViewLook = {
  width: 720,
  height: 480,
  maxFps: 40,
  rain: { width: 1.9, alpha: 0.62, dropletScale: 1.8 },
};

/** A weak phone and those who asked for no motion see the picture. */
const canBeAlive = (): boolean => {
  const { deviceMemory = 8 } = navigator as { deviceMemory?: number };
  return (
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    deviceMemory > 2 &&
    navigator.hardwareConcurrency > 2
  );
};

/** The view covers its place, so a part of it may stay outside. */
const getLook = (place: HTMLElement): ILakeViewLook => {
  const shown = Math.max(place.clientWidth, place.clientHeight * ASPECT, 1);
  const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
  const width = Math.round(Math.min(shown * density, MAX_WIDTH));
  const scale = Math.max(1, width / shown);
  return {
    width,
    height: Math.round(width / ASPECT),
    maxFps: 50,
    rain: { width: scale, alpha: 0.5, dropletScale: scale },
  };
};

interface ILiveLakeProps {
  lake: ILakeConfig;
  isSmall?: boolean;
  className?: string;
}

/**
 * A lake to look at, alive as in the game: the same hour, weather, water and
 * birds. Until it is ready there is its still picture.
 */
export function LiveLake({
  lake,
  isSmall = false,
  className = '',
}: ILiveLakeProps) {
  const weather = useAppSelector((s) => s.game.weather);
  const placeRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<LakeView | null>(null);
  const weatherRef = useRef(weather);

  useEffect(() => {
    weatherRef.current = weather;
    viewRef.current?.setWeather(weather);
  }, [weather]);

  useEffect(() => {
    const place = placeRef.current;
    if (!place || !canBeAlive()) return;

    let isGone = false;
    let view: LakeView | null = null;
    const observer = new IntersectionObserver(([entry]) =>
      view?.setVisible(entry.isIntersecting),
    );

    const open = async () => {
      // The engine is big, and the page does not wait for it.
      const engine = await import('@/game/engine/LakeView');
      if (isGone) return;
      view = new engine.LakeView(
        lake,
        weatherRef.current,
        isSmall ? SMALL_LOOK : getLook(place),
      );
      viewRef.current = view;
      const canvas = await view.start();
      if (!canvas) return;
      canvas.className = styles.view;
      place.append(canvas);
      observer.observe(place);
    };
    open().catch((error) =>
      console.warn('[LiveLake] Only the picture is shown:', error),
    );

    return () => {
      isGone = true;
      observer.disconnect();
      view?.destroy();
      viewRef.current = null;
    };
  }, [lake, isSmall]);

  return (
    <div
      ref={placeRef}
      className={`${styles.place} ${className}`}
      aria-hidden="true"
    >
      <img
        src={lake.timeOfDayConfig[TimeManager.getTimeOfDay()].bgImageUrl}
        alt=""
      />
    </div>
  );
}
