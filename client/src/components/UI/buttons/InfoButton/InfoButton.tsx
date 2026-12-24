import { useTranslation } from 'react-i18next';

import styles from './InfoButton.module.css';

interface InfoButtonProps {
  onClick: () => void;
}

/** Opens an explanation of the page it stands on. */
export const InfoButton = ({ onClick }: InfoButtonProps) => {
  const { t } = useTranslation();
  const label = t('common.howItWorks');

  return (
    <button
      type="button"
      className={styles.info_btn}
      onClick={onClick}
      title={label}
      aria-label={label}
    >
      <span className={styles.info_btn__icon}>i</span>
    </button>
  );
};
