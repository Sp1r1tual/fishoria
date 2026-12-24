import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import { ErrorScreen } from './ErrorScreen';

/** An address that leads nowhere. */
export function NotFound() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <ErrorScreen
      code="404"
      title={t('notFound.title')}
      text={t('notFound.description')}
    >
      <WoodyButton
        variant="green"
        onClick={() => navigate('/', { replace: true })}
        label={t('errorPage.goHome')}
      />
    </ErrorScreen>
  );
}
