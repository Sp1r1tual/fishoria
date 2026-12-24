import { useTranslation } from 'react-i18next';

import type { SupportedLanguageType } from '@/i18n';

import { useChangeLanguage } from '@/hooks/core/useChangeLanguage';

import styles from './LanguageSwitch.module.css';

const LANGUAGES: { code: SupportedLanguageType; name: string }[] = [
  { code: 'uk', name: 'Українська' },
  { code: 'en', name: 'English' },
];

/** For guests: they cannot open the settings of the game. */
export const LanguageSwitch = () => {
  const { t, i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();

  return (
    <div
      className={styles.switch}
      role="group"
      aria-label={t('settings.selectLanguage')}
    >
      {LANGUAGES.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          lang={code}
          className={styles.option}
          aria-pressed={i18n.language === code}
          aria-label={name}
          title={name}
          onClick={() => changeLanguage(code)}
        >
          {name.slice(0, 3)}
        </button>
      ))}
    </div>
  );
};
