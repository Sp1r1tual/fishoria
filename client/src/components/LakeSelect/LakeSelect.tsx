import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useSwipe } from '@/hooks/ui/useSwipe';

import { ConnectingModal } from '../UI/modals/ConnectingModal/ConnectingModal';
import { LiveLake } from '../UI/LiveLake/LiveLake';
import { StillLake } from '../UI/LiveLake/StillLake';
import { ScreenHeader } from '../UI/ScreenHeader/ScreenHeader';
import { LakeInfo } from './LakeInfo';
import { LakeStrip } from './LakeStrip';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { usePlayerQuery } from '@/queries/player.queries';
import { navigateTo } from '@/store/slices/uiSlice';
import { setCurrentLake } from '@/store/slices/gameSlice';
import { updateSettings } from '@/store/slices/settingsSlice';
import { selectGlobalConnectionStatus } from '@/store/slices/onlineSlice';

import { LAKES } from '@/common/configs/game';
import { TimeManager } from '@/game/managers/TimeManager';
import { isLakeUnlocked } from '@/common/utils/lake.util';

import boatIcon from '@/assets/ui/boat.webp';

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
  const [pendingLakeId, setPendingLakeId] = useState<string | null>(null);
  const lastLakeId = useAppSelector((s) => s.game.currentLakeId);
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const connectionStatus = useAppSelector(selectGlobalConnectionStatus);

  const isLocked = (lake: (typeof LAKES)[number]) =>
    !!player && !isLakeUnlocked(player, lake);

  const lake =
    LAKES.find(({ id }) => id === (chosen?.id ?? lastLakeId)) ?? LAKES[0];
  const previousLake = LAKES.find(({ id }) => id === chosen?.previousId);

  useEffect(() => preloadNeighbours(lake), [lake]);

  useEffect(() => {
    if (pendingLakeId && (connectionStatus === 'online' || !onlineMode)) {
      dispatch(setCurrentLake(pendingLakeId));
      dispatch(navigateTo('game'));

      setTimeout(() => {
        setPendingLakeId(null);
      }, 0);
    }
  }, [pendingLakeId, connectionStatus, onlineMode, dispatch]);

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
    if (onlineMode && connectionStatus !== 'online') {
      setPendingLakeId(lake.id);
    } else {
      dispatch(setCurrentLake(lake.id));
      dispatch(navigateTo('game'));
    }
  };

  const handleCancelWait = () => {
    if (pendingLakeId) {
      dispatch(updateSettings({ onlineMode: false }));
      dispatch(setCurrentLake(pendingLakeId));
      dispatch(navigateTo('game'));
      setPendingLakeId(null);
    }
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
        />
        <LakeInfo
          key={lake.id}
          lake={lake}
          stats={player?.lakeStats?.find(({ lakeId }) => lakeId === lake.id)}
          isLocked={isLocked(lake)}
          isFromLeft={isFromLeft}
          onGo={handleGo}
        />
        <LakeStrip
          lakes={LAKES.map((item) => ({
            lake: item,
            isLocked: isLocked(item),
          }))}
          chosenId={lake.id}
          onChoose={choose}
        />
      </div>

      <ConnectingModal
        isOpen={!!pendingLakeId}
        onCancel={handleCancelWait}
        onHide={() => setPendingLakeId(null)}
      />
    </main>
  );
}
