import { useTranslation } from 'react-i18next';

import { SectionHeader } from '../UI/SectionHeader/SectionHeader';
import { SettingToggle } from './SettingToggle';

import {
  useNewsletterMutation,
  useNewsletterQuery,
} from '@/queries/newsletter.queries';

import styles from './Settings.module.css';

export function NewsletterSection() {
  const { t } = useTranslation();
  const { data, isLoading } = useNewsletterQuery();
  const { mutate, isPending } = useNewsletterMutation();

  if (!data && !isLoading) return null;

  return (
    <section className={`panel ${styles.section}`}>
      <SectionHeader title={t('settings.newsletter')} />
      {data ? (
        <SettingToggle
          id="newsletter"
          label={t('settings.newsletterToggle')}
          isChecked={data.isSubscribed}
          onChange={(isSubscribed) => {
            if (!isPending) mutate(isSubscribed);
          }}
        />
      ) : (
        <p className={`${styles.toggle} ${styles.label}`} aria-busy>
          {t('settings.newsletterToggle')}
        </p>
      )}
      <p className={styles.hint}>{t('settings.newsletterHint')}</p>
    </section>
  );
}
