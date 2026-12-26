import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type {
  IPublicPlayerProfile,
  ConnectionStatusType,
} from '@/common/types';

import { Modal } from '../Modal/Modal';
import { ErrorView } from '@/components/UI/ErrorView/ErrorView';
import { ProfileEdit } from '@/components/ProfileEdit/ProfileEdit';
import { ProfileSkeleton } from './ProfileSkeleton';
import { ProfileView } from './ProfileView';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { usePlayerQuery } from '@/queries/player.queries';
import { selectGlobalConnectionStatus } from '@/store/slices/onlineSlice';

interface IProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: IPublicPlayerProfile | null;
  isError?: boolean;
}

export function ProfileModal({
  isOpen,
  onClose,
  player,
  isError = false,
}: IProfileModalProps) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);

  const { data: own } = usePlayerQuery();
  const connectionStatus = useAppSelector(selectGlobalConnectionStatus);
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const roomState = useAppSelector((s) => s.online.roomState);
  // At the lake the form would cover the fishing.
  const isInMenu = useAppSelector((s) => s.ui.screen !== 'game');

  if (!isOpen) return null;

  const isOwn = !!player && player.user.id === own?.user.id;

  const getStatus = (): ConnectionStatusType => {
    if (!onlineMode || !player) return 'offline';
    if (isOwn) return connectionStatus;
    return roomState?.users?.some(({ id }) => id === player.user.id)
      ? 'online'
      : 'offline';
  };

  const handleClose = () => {
    setIsEditing(false);
    onClose();
  };

  const renderContent = () => {
    if (isError) return <ErrorView message={t('profile.errorLoading')} />;
    if (!player) return <ProfileSkeleton />;
    if (isEditing) return <ProfileEdit onClose={() => setIsEditing(false)} />;

    return (
      <ProfileView
        // The window was opened with a copy: after an edit it is old.
        player={isOwn && own ? own : player}
        own={isOwn ? own : undefined}
        status={getStatus()}
        onEdit={isOwn && isInMenu ? () => setIsEditing(true) : undefined}
      />
    );
  };

  return (
    <Modal
      isOpen
      onClose={handleClose}
      title={t(isEditing ? 'profile.editTitle' : 'profile.playerProfile')}
      showCloseButton
      maxWidth="600px"
    >
      {renderContent()}
    </Modal>
  );
}
