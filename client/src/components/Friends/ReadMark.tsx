import { useTranslation } from 'react-i18next';

import styles from './Conversation.module.css';

export function ReadMark({ isRead }: { isRead: boolean }) {
  const { t } = useTranslation();
  const label = t(isRead ? 'friends.read' : 'friends.delivered');

  return (
    <svg
      className={`${styles.mark} ${isRead ? styles.read : ''}`}
      viewBox="0 0 18 12"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      {isRead && <path d="M1.5 6.5 5 10l7-8" />}
      <path d="M6.5 6.5 10 10l7-8" />
    </svg>
  );
}
