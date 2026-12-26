import logo from '@/assets/landing/studio_logo.webp';

import styles from './StudioLogo.module.css';

export const StudioLogo = () => (
  <img
    src={logo}
    alt="Atmosphoria Software"
    width={900}
    height={382}
    loading="lazy"
    decoding="async"
    className={styles.logo}
  />
);
