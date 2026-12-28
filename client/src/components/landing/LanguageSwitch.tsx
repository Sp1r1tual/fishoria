import { useTranslation } from 'react-i18next';

import type { SupportedLanguageType } from '@/i18n';

import { SegmentedSwitch } from '@/components/UI/SegmentedSwitch/SegmentedSwitch';

import { useChangeLanguage } from '@/hooks/core/useChangeLanguage';

const LANGUAGES: readonly {
  value: SupportedLanguageType;
  label: string;
  title: string;
  lang: string;
}[] = [
  { value: 'uk', label: 'Укр', title: 'Українська', lang: 'uk' },
  { value: 'en', label: 'Eng', title: 'English', lang: 'en' },
];

export const LanguageSwitch = () => {
  const { t, i18n } = useTranslation();
  const changeLanguage = useChangeLanguage();

  return (
    <SegmentedSwitch
      size="sm"
      segments={LANGUAGES}
      value={LANGUAGES.find(({ value }) => value === i18n.language)?.value}
      onChange={changeLanguage}
      ariaLabel={t('settings.selectLanguage')}
    />
  );
};
