import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useSwipe } from '@/hooks/ui/useSwipe';

import { LiveLake } from '../UI/LiveLake/LiveLake';
import { StillLake } from '../UI/LiveLake/StillLake';
import { CircleButton } from '../UI/buttons/CircleButton/CircleButton';
import { ScreenHeader } from '../UI/ScreenHeader/ScreenHeader';
import { LakeInfo } from './LakeInfo';
import { LakeStrip } from './LakeStrip';
import { TimePlayer } from './TimePlayer';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { usePlayerQuery } from '@/queries/player.queries';
import { navigateTo } from '@/store/slices/uiSlice';
import { setCurrentLake } from '@/store/slices/gameSlice';

import { LAKES } from '@/common/configs/game';
import { TimeManager } from '@/game/managers/TimeManager';
import { isLakeUnlocked } from '@/common/utils/lake.util';

import boatIcon from '@/assets/ui/boat.webp';
import clockIcon from '@/assets/ui/clock.svg';

import styles from './LakeSelect.module.css';

/** One swipe away: loaded ahead, after everything the player already sees. */
const preloadNeighbours = (lake: (typeof LAKES)[number]) => {
  const index = LAKES.indexOf(lake);
  const timeOfDay = TimeManager.getTimeOfDay();
  for (const neighbour of [LAKES[index + 1], LAKES[index - 1]]) {
    if (!neighbour) continue;
    const picture = new Image();
    picture.fetchPriority = 'low';
    picture.src = neighbour.timeOfDayConfig[timeOfDay].bgImageUrl;
  }
};

export function LakeSelect() {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();
  const playClick = useClickSound();

  const [chosen, setChosen] = useState<{ id: string; previousId: string }>();
  const [isTimeOpen, setIsTimeOpen] = useState(false);
  const lastLakeId = useAppSelector((s) => s.game.currentLakeId);

  const isLocked = (lake: (typeof LAKES)[number]) =>
    !!player && !isLakeUnlocked(player, lake);

  const lake =
    LAKES.find(({ id }) => id === (chosen?.id ?? lastLakeId)) ?? LAKES[0];
  const previousLake = LAKES.find(({ id }) => id === chosen?.previousId);

  useEffect(() => preloadNeighbours(lake), [lake]);

  const choose = (id: string) => {
    if (id !== lake.id) setChosen({ id, previousId: lake.id });
  };

  const swipe = useSwipe((direction) => {
    const next = LAKES[LAKES.indexOf(lake) + (direction === 'left' ? 1 : -1)];
    if (!next) return;
    playClick();
    choose(next.id);
  });
  const isFromLeft =
    !!previousLake && LAKES.indexOf(previousLake) > LAKES.indexOf(lake);

  const handleGo = () => {
    dispatch(setCurrentLake(lake.id));
    dispatch(navigateTo('game'));
  };

  return (
    <main className={styles.page} {...swipe}>
      {previousLake && (
        <div className={styles.previous}>
          <StillLake lake={previousLake} />
        </div>
      )}
      <LiveLake key={lake.id} lake={lake} className={styles.scene} />
      <div className={styles.shade} />

      <div className={styles.content}>
        <ScreenHeader
          title={t('lakeSelect.title')}
          titleIcon={boatIcon}
          onBack={() => dispatch(navigateTo('mainMenu'))}
          headerExtra={
            <CircleButton
              size="lg"
              className={isTimeOpen ? styles.time_open : ''}
              icon={<img src={clockIcon} alt="" className={styles.clock} />}
              title={t('lakeSelect.time')}
              isExpanded={isTimeOpen}
              onClick={() => setIsTimeOpen(!isTimeOpen)}
            />
          }
        />
        <div className={styles.middle}>
          <LakeInfo
            key={lake.id}
            lake={lake}
            stats={player?.lakeStats?.find(({ lakeId }) => lakeId === lake.id)}
            isLocked={isLocked(lake)}
            isFromLeft={isFromLeft}
            onGo={handleGo}
          />
          {isTimeOpen && <TimePlayer />}
        </div>
        <LakeStrip
          lakes={LAKES.map((item) => ({
            lake: item,
            isLocked: isLocked(item),
          }))}
          chosenId={lake.id}
          onChoose={choose}
        />
      </div>
    </main>
  );
}
