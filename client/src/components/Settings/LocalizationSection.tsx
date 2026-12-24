import { useTranslation } from 'react-i18next';

import type { SupportedLanguageType } from '@/i18n';

import { WoodySelect } from '../UI/WoodySelect/WoodySelect';

import { useChangeLanguage } from '@/hooks/core/useChangeLanguage';

import styles from './Settings.module.css';

export function LocalizationSection() {
  const { t, i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();

  return (
    <section className={styles['settings__section']}>
      <h3 className={styles['settings__section-title']}>
        {t('settings.localization')}
      </h3>
      <div className={styles['settings__field']}>
        <span id="language-select-label" className={styles['settings__label']}>
          {t('settings.selectLanguage')}
        </span>
        <WoodySelect
          ariaLabelledBy="language-select-label"
          size="sm"
          value={i18n.language ?? 'en'}
          onChange={(val) => changeLanguage(val as SupportedLanguageType)}
          options={[
            { value: 'en', label: t('settings.langEn') },
            { value: 'uk', label: t('settings.langUk') },
          ]}
        />
      </div>
    </section>
  );
}
