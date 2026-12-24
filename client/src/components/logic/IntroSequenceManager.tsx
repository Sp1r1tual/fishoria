import { useState } from 'react';

import { WelcomeModal } from '../UI/WelcomeModal/WelcomeModal';
import { FullscreenTip } from '../UI/FullscreenTip/FullscreenTip';
import { DailyRewardModal } from '../UI/modals/DailyRewardModal/DailyRewardModal';

type SequenceStep = 'welcome' | 'fullscreen' | 'none';

const WELCOME_KEY = 'fishoria_welcome_shown';
const FULLSCREEN_KEY = 'fishoria_fullscreen_tip_shown';

/** The windows of the first visit, one after another; the reward comes last. */
export const IntroSequenceManager = () => {
  const [step, setStep] = useState<SequenceStep>(() => {
    if (!localStorage.getItem(WELCOME_KEY)) return 'welcome';
    if (!localStorage.getItem(FULLSCREEN_KEY) && !document.fullscreenElement) {
      return 'fullscreen';
    }
    return 'none';
  });

  if (step === 'welcome') {
    return (
      <WelcomeModal
        onClose={() =>
          setStep(localStorage.getItem(FULLSCREEN_KEY) ? 'none' : 'fullscreen')
        }
      />
    );
  }

  if (step === 'fullscreen') {
    return (
      <FullscreenTip
        onClose={() => {
          localStorage.setItem(FULLSCREEN_KEY, 'true');
          setStep('none');
        }}
      />
    );
  }

  return <DailyRewardModal />;
};
