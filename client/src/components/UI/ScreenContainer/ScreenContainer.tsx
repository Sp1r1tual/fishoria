import type { ReactNode } from 'react';

import { BluredOverlay } from '../BluredOverlay/BluredOverlay';
import { ScreenHeader } from '../ScreenHeader/ScreenHeader';

import mainBg from '@/assets/ui/main_menu_background.webp';

import styles from './ScreenContainer.module.css';

interface ScreenContainerProps {
  children: ReactNode;
  title?: string;
  titleIcon?: string;
  onBack: () => void;
  background?: string;
  className?: string;
  headerExtra?: ReactNode;
  backdrop?: ReactNode;
  onInfo?: () => void;
  width?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  withScrollFade?: boolean;
}

export function ScreenContainer({
  children,
  title,
  titleIcon,
  onBack,
  background = mainBg,
  className = '',
  headerExtra,
  backdrop,
  onInfo,
  width = 'md',
  withScrollFade = false,
}: ScreenContainerProps) {
  const widthClass = styles[`width-${width}`];

  return (
    <main className={`${styles.container} ${className}`}>
      {backdrop !== undefined ? (
        backdrop
      ) : (
        <>
          <div
            className={styles.container__bg}
            style={{
              backgroundImage: `url(${background})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }}
          />
          <BluredOverlay opacity={0.3} blurSize="5px" />
        </>
      )}

      <div className={`${styles.container__inner} ${widthClass} fade-in`}>
        <ScreenHeader
          title={title}
          titleIcon={titleIcon}
          onBack={onBack}
          headerExtra={headerExtra}
          onInfo={onInfo}
        />

        <div
          className={`${styles.container__content} ${
            withScrollFade ? styles.with_fade : ''
          }`}
        >
          {children}
        </div>
      </div>
    </main>
  );
}
