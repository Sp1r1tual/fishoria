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
  const { data } = useNewsletterQuery();
  const { mutate, isPending } = useNewsletterMutation();

  // Until the choice is known there is nothing true to show.
  if (!data) return null;

  return (
    <section className={`panel ${styles.section}`}>
      <SectionHeader title={t('settings.newsletter')} />
      <SettingToggle
        id="newsletter"
        label={t('settings.newsletterToggle')}
        isChecked={data.isSubscribed}
        onChange={(isSubscribed) => {
          if (!isPending) mutate(isSubscribed);
        }}
      />
      <p className={styles.hint}>{t('settings.newsletterHint')}</p>
    </section>
  );
}
