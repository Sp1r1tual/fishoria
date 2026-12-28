import { useEffect, type ReactNode } from 'react';

import { hideInitialLoader } from '@/common/utils/initial-loader.util';

import { Fireflies } from '@/components/Effects/Fireflies/Fireflies';
import { HangingSign } from '@/components/UI/Cabin/Cabin';

import mainBg from '@/assets/ui/main_menu_background.webp';
import brokenTackle from '@/assets/ui/gear_fail.webp';

import styles from './ErrorScreen.module.css';

interface ErrorScreenProps {
  code?: string;
  title: string;
  text: string;
  note?: string;
  details?: string;
  children: ReactNode;
}

export function ErrorScreen({
  code,
  title,
  text,
  note,
  details,
  children,
}: ErrorScreenProps) {
  useEffect(() => {
    hideInitialLoader();
  }, []);

  return (
    <div className={styles.screen}>
      <div
        className={styles.background}
        style={{ backgroundImage: `url(${mainBg})` }}
        aria-hidden="true"
      />
      <Fireflies count={25} spawnRangeY={[45, 90]} />

      <main className={styles.card}>
        <HangingSign className={styles.sign}>
          {code ? (
            <p className={styles.code} aria-hidden="true">
              {code}
            </p>
          ) : (
            <img src={brokenTackle} alt="" className={styles.picture} />
          )}

          <h1 className={styles.title}>{title}</h1>
          <p className={styles.text}>{text}</p>
          {note && <p className={styles.text}>{note}</p>}

          {import.meta.env.DEV && details && (
            <pre className={styles.details}>{details}</pre>
          )}

          <div className={styles.buttons}>{children}</div>
        </HangingSign>
      </main>
    </div>
  );
}
