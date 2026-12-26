import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useSwipe } from '@/hooks/ui/useSwipe';

import { ConnectingModal } from '../UI/modals/ConnectingModal/ConnectingModal';
import { LiveLake } from '../UI/LiveLake/LiveLake';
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
import { isLakeUnlocked } from '@/common/utils/lake.util';

import boatIcon from '@/assets/ui/boat.webp';

import styles from './LakeSelect.module.css';

/** The chosen lake on the whole screen, and the others in a strip under it. */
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

  // Where the player fished the last time, else the first one.
  const lake =
    LAKES.find(({ id }) => id === (chosen?.id ?? lastLakeId)) ?? LAKES[0];
  const previousLake = LAKES.find(({ id }) => id === chosen?.previousId);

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
  // The card comes from the side of its picture in the strip.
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
      {/* The next lake comes up over the one that was here. */}
      {previousLake && (
        <img
          src={previousLake.timeOfDayConfig.day.bgImageUrl}
          alt=""
          className={styles.previous}
        />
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
