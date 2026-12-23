import { useTranslation } from 'react-i18next';

import { LegalPage } from '@/components/LegalPage/LegalPage';

export function PrivacyPage() {
  const { t } = useTranslation();

  return (
    <LegalPage
      title={t('privacy.title', 'Privacy Policy')}
      text={t('privacy.text')}
    />
  );
}
