import type { ReactNode } from 'react';

import { CarvedPanel, WoodenTag } from '../Cabin/Cabin';

import styles from './Cabinet.module.css';

interface ICabinetProps {
  title: string;
  extra?: ReactNode;
  /** A canvas awning, as over a market stall. */
  hasAwning?: boolean;
  children: ReactNode;
}

export const Cabinet = ({
  title,
  extra,
  hasAwning = false,
  children,
}: ICabinetProps) => (
  <section className={`${styles.cabinet} ${hasAwning ? styles.stall : ''}`}>
    <header className={styles.cornice}>
      <CarvedPanel className={styles.title}>
        <h2>{title}</h2>
        {extra}
      </CarvedPanel>
    </header>
    <div className={styles.inside}>{children}</div>
  </section>
);

export const ShelfNote = ({ children }: { children: ReactNode }) => (
  <p className={styles.remark}>{children}</p>
);

export const EmptyShelf = ({ children }: { children: ReactNode }) => (
  <div className={styles.empty}>
    <WoodenTag isPlain className={styles.note}>
      {children}
    </WoodenTag>
  </div>
);
