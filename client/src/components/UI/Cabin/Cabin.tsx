import type { ReactNode } from 'react';

import lampImg from '@/assets/trophies/lamp.webp';

import styles from './Cabin.module.css';

interface ICabinWallProps {
  label: string;
  className?: string;
  children: ReactNode;
}

export const CabinWall = ({
  label,
  className = '',
  children,
}: ICabinWallProps) => (
  <section className={`${styles.wall} ${className}`} aria-label={label}>
    {children}
  </section>
);

export const CabinBackdrop = ({ hasFloor = true }: { hasFloor?: boolean }) => (
  <div className={styles.room} aria-hidden="true">
    {hasFloor && <div className={styles.floor} />}
  </div>
);

export const WallLamp = ({ isLit = true }: { isLit?: boolean }) => (
  <>
    <img
      src={lampImg}
      alt=""
      className={`${styles.lamp} ${isLit ? '' : styles.off}`}
    />
    {isLit && (
      <>
        <span className={styles.slit} />
        <span className={styles.light} />
      </>
    )}
  </>
);

interface IBrassPlateProps {
  isEmpty?: boolean;
  className?: string;
  children: ReactNode;
}

export const BrassPlate = ({
  isEmpty = false,
  className = '',
  children,
}: IBrassPlateProps) => (
  <span
    className={`${styles.plate} ${isEmpty ? styles.empty : ''} ${className}`}
  >
    {children}
  </span>
);

interface IWoodenTagProps {
  isPlain?: boolean;
  className?: string;
  children: ReactNode;
}

export const WoodenTag = ({
  isPlain = false,
  className = '',
  children,
}: IWoodenTagProps) => (
  <div className={`${styles.tag} ${isPlain ? styles.plain : ''} ${className}`}>
    {children}
  </div>
);

interface ICarvedPanelProps {
  className?: string;
  children: ReactNode;
}

export const CarvedPanel = ({
  className = '',
  children,
}: ICarvedPanelProps) => (
  <div className={`${styles.panel} ${className}`}>{children}</div>
);

interface IHangingSignProps {
  className?: string;
  children: ReactNode;
}

export const HangingSign = ({
  className = '',
  children,
}: IHangingSignProps) => (
  <div className={`${styles.sign} ${className}`}>
    <CarvedPanel>{children}</CarvedPanel>
  </div>
);
