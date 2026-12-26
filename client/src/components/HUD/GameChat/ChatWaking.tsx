import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from './GameChat.module.css';

/** The usual time the server needs, and the time after which it is too much. */
const WAKING_SEC = 35;
const TOO_LONG_SEC = 75;

interface IChatWakingProps {
  since: number;
}

export function ChatWaking({ since }: IChatWakingProps) {
  const { t } = useTranslation();
  const [passedSec] = useState(() => (Date.now() - since) / 1000);
  const [isTooLong, setIsTooLong] = useState(passedSec > TOO_LONG_SEC);

  useEffect(() => {
    const timer = setTimeout(
      () => setIsTooLong(true),
      Math.max(0, TOO_LONG_SEC - passedSec) * 1000,
    );
    return () => clearTimeout(timer);
  }, [passedSec]);

  return (
    <div className={styles.waking} role="status">
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15" />
        <circle
          cx="18"
          cy="18"
          r="15"
          pathLength="100"
          style={{
            animationDuration: `${WAKING_SEC}s`,
            animationDelay: `${-passedSec}s`,
          }}
        />
      </svg>
      <p>{t(isTooLong ? 'hud.chat.noAnswer' : 'hud.chat.waking')}</p>
      <p>{t('hud.chat.fishMeanwhile')}</p>
    </div>
  );
}
