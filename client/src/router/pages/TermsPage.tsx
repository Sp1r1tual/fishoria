import { useTranslation } from 'react-i18next';

import { LegalPage } from '@/components/LegalPage/LegalPage';

export function TermsPage() {
  const { t } = useTranslation();

  return (
    <LegalPage
      title={t('terms.title', 'Terms of Service')}
      text={t('terms.text')}
    />
  );
}
