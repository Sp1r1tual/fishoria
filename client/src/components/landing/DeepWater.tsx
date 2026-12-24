import { Bubbles } from '@/components/UI/Bubbles/Bubbles';

import carp from '@/assets/landing/shadow_carp.webp';
import perch from '@/assets/landing/shadow_perch.webp';
import pike from '@/assets/landing/shadow_pike.webp';

import styles from './DeepWater.module.css';

/** The light of the surface, far fish and bubbles behind the page. */
export const DeepWater = () => (
  <>
    <div className={styles.water} aria-hidden="true">
      <span className={styles.rays} />
      <span className={`${styles.rays} ${styles.raysSlow}`} />
      <img src={pike} alt="" className={`${styles.fish} ${styles.pike}`} />
      <img src={carp} alt="" className={`${styles.fish} ${styles.carp}`} />
      <img src={perch} alt="" className={`${styles.fish} ${styles.perch}`} />
    </div>
    <Bubbles count={24} isFixed />
  </>
);
