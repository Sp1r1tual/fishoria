import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { LineIcon } from '../UI/icons/LineIcon';

import { SUPPORT_EMAIL } from '@/common/constants/links';

import { version } from '../../../package.json';

import styles from './Footer.module.css';

const ICONS = {
  privacy: <path d="M12 3l7 3v5c0 4.6-3 8.2-7 10-4-1.800-7-5.400-7-10V6z" />,
  terms: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />,
  support: <path d="M3 6h18v12H3zM3.500 6.500L12 13l8.500-6.500" />,
};

const renderIcon = (icon: ReactNode) => <LineIcon>{icon}</LineIcon>;

export function Footer() {
  const currentYear = new Date().getFullYear();
  const { t } = useTranslation();

  return (
    <footer className={styles.footer}>
      <div className={styles.content}>
        <div className={styles.info}>
          <p className={styles.name}>
            Fishoria <span>v{version}-beta</span>
          </p>
          <p className={styles.copyright}>
            © {currentYear} Atmosphoria Software
          </p>
        </div>

        <nav className={styles.links}>
          <Link to="/privacy">
            {renderIcon(ICONS.privacy)}
            {t('footer.privacy')}
          </Link>
          <Link to="/terms">
            {renderIcon(ICONS.terms)}
            {t('footer.terms')}
          </Link>
          <a href={`mailto:${SUPPORT_EMAIL}`}>
            {renderIcon(ICONS.support)}
            {t('footer.support')}
          </a>
        </nav>
      </div>
    </footer>
  );
}
