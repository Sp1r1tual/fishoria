import { useEffect } from 'react';
import { useRouteError, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import { ErrorScreen } from './ErrorScreen';

/** A page that broke while it was opening or being shown. */
export function ErrorElement() {
  const error = useRouteError() as { statusText?: string; message?: string };
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    console.error('Router Error:', error);
  }, [error]);

  return (
    <ErrorScreen
      title={t('errorPage.title')}
      text={t('errorPage.description')}
      details={error?.statusText || error?.message}
    >
      <WoodyButton
        variant="brown"
        onClick={() => navigate(-1)}
        label={t('errorPage.goBack')}
      />
      <WoodyButton
        variant="green"
        onClick={() => navigate('/', { replace: true })}
        label={t('errorPage.goHome')}
      />
    </ErrorScreen>
  );
}
