import type { ReactNode } from 'react';

import lampImg from '@/assets/trophies/lamp.webp';

import styles from './Cabin.module.css';

interface ICabinWallProps {
  label: string;
  /** Places what hangs on the wall. */
  className?: string;
  children: ReactNode;
}

/** The wall of a wooden cabin with its floor. */
export const CabinWall = ({
  label,
  className = '',
  children,
}: ICabinWallProps) => (
  <section className={styles.room} aria-label={label}>
    <div className={`${styles.wall} ${className}`}>{children}</div>
    <div className={styles.floor} aria-hidden="true" />
  </section>
);

/** Hangs over its parent, which has to be positioned, and lights it. */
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
  /** Of dark wood and without screws: nothing to be proud of yet. */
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

interface ICarvedPanelProps {
  className?: string;
  children: ReactNode;
}

/** A dark panel cut into the wood, so the letters stand out. */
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

/** An oak plank on two ropes. */
export const HangingSign = ({
  className = '',
  children,
}: IHangingSignProps) => (
  <div className={`${styles.sign} ${className}`}>
    <CarvedPanel>{children}</CarvedPanel>
  </div>
);
