import { Spinner } from '../UI/Spinner/Spinner';
import { ProfileEditForm } from './ProfileEditForm';

import { usePlayerQuery } from '@/queries/player.queries';

import styles from './ProfileEdit.module.css';

export function ProfileEdit() {
  const { data: player, isLoading } = usePlayerQuery();

  if (isLoading || !player) {
    return (
      <div className={styles.loading}>
        <Spinner size="lg" />
      </div>
    );
  }

  return <ProfileEditForm player={player} />;
}
