import { useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { WoodySelect } from '../UI/WoodySelect/WoodySelect';

import { updateSettings } from '@/store/slices/settingsSlice';
import { useUpdateLanguageMutation } from '@/queries/player.queries';

import styles from './Settings.module.css';

export function LocalizationSection() {
  const dispatch = useDispatch();
  const { mutate: updateLangOnServer } = useUpdateLanguageMutation();
  const { t, i18n } = useTranslation();

  const handleLanguageChange = useCallback(
    async (lang: 'en' | 'uk') => {
      await i18n.changeLanguage(lang);
      dispatch(updateSettings({ language: lang }));
      updateLangOnServer(lang);
    },
    [updateLangOnServer, dispatch, i18n],
  );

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
          onChange={(val) => handleLanguageChange(val as 'en' | 'uk')}
          options={[
            { value: 'en', label: t('settings.langEn') },
            { value: 'uk', label: t('settings.langUk') },
          ]}
        />
      </div>
    </section>
  );
}
