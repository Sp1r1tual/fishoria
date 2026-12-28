import { useState } from 'react';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { RudiWelcome } from '../Rudi/RudiWelcome';
import { useRudiProgress } from '../Rudi/rudi-progress';
import { FullscreenTip } from '../UI/FullscreenTip/FullscreenTip';
import { DailyRewardModal } from '../UI/modals/DailyRewardModal/DailyRewardModal';

import { selectIsAtLake } from '@/store/slices/uiSlice';

import { isWholeScreen } from '@/common/utils/device.util';

const FULLSCREEN_KEY = 'fishoria_fullscreen_tip_shown';

export const IntroSequenceManager = () => {
  const { progress, lesson, start, stop } = useRudiProgress();
  const isAtLake = useAppSelector(selectIsAtLake);
  const [isTipDue, setIsTipDue] = useState(
    () => !localStorage.getItem(FULLSCREEN_KEY) && !isWholeScreen(),
  );

  if (lesson === 'fish' && !progress) {
    return <RudiWelcome onStart={start} onSkip={stop} />;
  }

  if (isTipDue) {
    return (
      <FullscreenTip
        onClose={() => {
          localStorage.setItem(FULLSCREEN_KEY, 'true');
          setIsTipDue(false);
        }}
      />
    );
  }

  // At a lake it would come in the middle of fishing: it waits in the menu.
  return isAtLake ? null : <DailyRewardModal />;
};
