import { useNavigation } from 'react-router';

import styles from './GlobalLoader.module.css';

export function GlobalLoader() {
  const isLoading = useNavigation().state === 'loading';

  return (
    <div
      className={`${styles.loader} ${isLoading ? styles.loading : styles.done}`}
      aria-hidden="true"
    >
      <div className={styles.line} />
    </div>
  );
}
