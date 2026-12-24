import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { GITHUB_URL, SUPPORT_EMAIL } from '@/common/constants/links';

import { version } from '../../../package.json';

import styles from './Footer.module.css';

export function Footer() {
  const currentYear = new Date().getFullYear();
  const { t } = useTranslation();

  return (
    <footer className={styles.footer}>
      <div className={styles.footer__content}>
        <div className={styles.footer__info}>
          <span className={styles.footer__version}>v{version}-beta</span>
          <span className={styles.footer__divider} aria-hidden="true">
            |
          </span>
          <span>© {currentYear} Atmosphoria Software</span>
        </div>

        <div className={styles.footer__line} />

        <nav className={styles.footer__links}>
          <Link to="/privacy" className={styles.footer__link}>
            {t('footer.privacy')}
          </Link>
          <Link to="/terms" className={styles.footer__link}>
            {t('footer.terms')}
          </Link>
          <a href={`mailto:${SUPPORT_EMAIL}`} className={styles.footer__link}>
            {t('footer.support')}
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.footer__link}
          >
            {t('footer.github')}
          </a>
        </nav>
      </div>
    </footer>
  );
}
