import { useTranslation } from 'react-i18next';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import { ErrorScreen } from './ErrorScreen';

export const ServerUnavailable = () => {
  const { t } = useTranslation();

  return (
    <ErrorScreen
      code="500"
      title={t('serverUnavailable.title')}
      text={t('serverUnavailable.description')}
    >
      <WoodyButton
        variant="green"
        onClick={() => (window.location.href = '/')}
        label={t('common.retry')}
      />
    </ErrorScreen>
  );
};
