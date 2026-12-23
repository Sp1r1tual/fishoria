import { useNavigation } from 'react-router';

import styles from './GlobalLoader.module.css';

/** The thin line on top while the next page is on its way. */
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
