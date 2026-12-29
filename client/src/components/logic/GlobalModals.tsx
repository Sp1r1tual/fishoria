import { ProfileModal } from '../UI/modals/ProfileModal/ProfileModal';
import { WeatherForecastModal } from '../UI/modals/WeatherForecastModal/WeatherForecastModal';
import { Conversation } from '../Friends/Conversation';
import { RudiGuide } from '../Rudi/RudiGuide';
import { IntroSequenceManager } from './IntroSequenceManager';
import { LossSync } from '../GameCanvas/LossSync';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { useFriendEvents } from '@/hooks/game/useFriendEvents';
import { closeProfileModal, closeWeatherModal } from '@/store/slices/uiSlice';

export function GlobalModals() {
  const dispatch = useAppDispatch();
  useFriendEvents();

  const profileModal = useAppSelector((s) => s.ui.profileModal);
  const conversation = useAppSelector((s) => s.ui.conversation);
  const isWeatherModalOpen = useAppSelector((s) => s.ui.isWeatherModalOpen);

  return (
    <>
      <ProfileModal
        isOpen={profileModal.isOpen}
        player={profileModal.player}
        isError={profileModal.isError}
        onClose={() => dispatch(closeProfileModal())}
      />

      <WeatherForecastModal
        isOpen={isWeatherModalOpen}
        onClose={() => dispatch(closeWeatherModal())}
      />

      {conversation && (
        <Conversation key={conversation.id} friend={conversation} />
      )}

      <IntroSequenceManager />
      <RudiGuide />
      <LossSync />
    </>
  );
}
