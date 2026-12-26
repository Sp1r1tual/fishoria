import type { ILakeConfig } from '@/common/types';

import { LiveLake } from '../UI/LiveLake/LiveLake';

import frameImg from '@/assets/trophies/window.webp';

import styles from './LakeWindow.module.css';

/** The lake behind the window. */
export const LakeWindow = ({ lake }: { lake: ILakeConfig }) => (
  <div className={styles.frame} aria-hidden="true">
    <LiveLake lake={lake} isSmall className={styles.glass} />
    <img src={frameImg} alt="" className={styles.wood} />
  </div>
);
