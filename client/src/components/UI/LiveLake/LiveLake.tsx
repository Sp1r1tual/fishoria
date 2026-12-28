import { useEffect, useRef, useState } from 'react';

import type { ILakeConfig } from '@/common/types';
import type { LakeView } from '@/game/engine/LakeView';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { canBeAlive, getLook, SMALL_LOOK } from './live-look';
import { StillLake } from './StillLake';

import styles from './LiveLake.module.css';

interface ILiveLakeProps {
  lake: ILakeConfig;
  isSmall?: boolean;
  className?: string;
}

export function LiveLake({
  lake,
  isSmall = false,
  className = '',
}: ILiveLakeProps) {
  const weather = useAppSelector((s) => s.game.weather);
  const placeRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<LakeView | null>(null);
  const weatherRef = useRef(weather);
  const [isAlive, setIsAlive] = useState(false);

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
      setIsAlive(true);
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
      setIsAlive(false);
    };
  }, [lake, isSmall]);

  return (
    <div
      ref={placeRef}
      className={`${styles.place} ${className}`}
      aria-hidden="true"
    >
      <StillLake lake={lake} isCovered={isAlive} />
    </div>
  );
}
