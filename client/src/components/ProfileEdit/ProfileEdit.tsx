import { Spinner } from '../UI/Spinner/Spinner';
import { ProfileEditForm } from './ProfileEditForm';

import { usePlayerQuery } from '@/queries/player.queries';

import styles from './ProfileEdit.module.css';

interface IProfileEditProps {
  /** The changes are saved, or not wanted any more. */
  onClose: () => void;
}

export function ProfileEdit({ onClose }: IProfileEditProps) {
  const { data: player, isLoading } = usePlayerQuery();

  if (isLoading || !player) {
    return (
      <div className={styles.loading}>
        <Spinner size="lg" />
      </div>
    );
  }

  return <ProfileEditForm player={player} onClose={onClose} />;
}
