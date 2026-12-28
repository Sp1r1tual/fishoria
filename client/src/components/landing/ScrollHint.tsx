import { useTranslation } from 'react-i18next';

import { ChevronIcon } from '@/components/UI/icons/ChevronIcon';

import { useScrolled } from '@/hooks/ui/useScrolled';

import styles from './ScrollHint.module.css';

/** There is more under the first screen. It goes away with the first scroll. */
export const ScrollHint = () => {
  const { t } = useTranslation();
  const isUseless = useScrolled(24);

  return (
    <a
      href="#features"
      className={`${styles.hint} ${isUseless ? styles.gone : ''}`}
      aria-label={t('landing.nav.features')}
    >
      <ChevronIcon />
    </a>
  );
};
