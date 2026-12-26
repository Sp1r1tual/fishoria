import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';

import { useChangeLanguage } from '@/hooks/core/useChangeLanguage';

import styles from './Settings.module.css';

export function LocalizationSection() {
  const { t, i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();

  const languages = [
    { code: 'uk', name: t('settings.langUk') },
    { code: 'en', name: t('settings.langEn') },
  ] as const;

  return (
    <section className={`panel ${styles.section}`}>
      <SectionHeader title={t('settings.localization')} />
      <div
        className={styles.languages}
        role="group"
        aria-label={t('settings.selectLanguage')}
      >
        {languages.map(({ code, name }) => {
          const isChosen = i18n.language === code;

          return (
            <WoodyButton
              key={code}
              variant={isChosen ? 'green' : 'brown'}
              lang={code}
              aria-pressed={isChosen}
              onClick={() => {
                if (!isChosen) changeLanguage(code);
              }}
              label={name}
            />
          );
        })}
      </div>
    </section>
  );
}
