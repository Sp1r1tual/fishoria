import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import styles from './AuthForm.module.css';

/** A new tab: a half-filled form must survive the reading. */
const link = (to: string) => <Link to={to} target="_blank" />;

export const LegalNotice = () => {
  // `Trans` does not follow the language itself: a new `t` renders it again.
  const { t } = useTranslation();

  return (
    <p className={styles.legal}>
      <Trans
        t={t}
        i18nKey="landing.auth.legalNotice"
        components={{ terms: link('/terms'), privacy: link('/privacy') }}
      />
    </p>
  );
};
