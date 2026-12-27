import mobile from '@/assets/landing/lake_bottom_mobile.webp';
import wide from '@/assets/landing/lake_bottom.webp';

import styles from './LakeBottom.module.css';

/** The end of the dive: the page lies on it together with the footer. */
export const LakeBottom = () => (
  <picture className={styles.bottom} aria-hidden="true" data-lake-bottom>
    <source media="(max-width: 700px)" srcSet={mobile} />
    <img src={wide} alt="" loading="lazy" decoding="async" />
  </picture>
);
