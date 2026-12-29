import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { PeopleIcon } from '../UI/icons/PeopleIcon';

import { useFriendsNews } from '@/queries/friends.queries';

import styles from './FriendsButton.module.css';

export function FriendsButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const playClick = useClickSound();
  const news = useFriendsNews();

  return (
    <button
      type="button"
      className={styles.button}
      title={t('friends.title')}
      aria-label={
        news > 0
          ? `${t('friends.title')}. ${t('friends.news')}: ${news}`
          : t('friends.title')
      }
      onClick={() => {
        playClick();
        navigate('/friends');
      }}
    >
      <PeopleIcon />
      <span className={styles.label}>{t('friends.title')}</span>
      {news > 0 && (
        <span className={styles.badge}>{news > 99 ? '99+' : news}</span>
      )}
    </button>
  );
}
