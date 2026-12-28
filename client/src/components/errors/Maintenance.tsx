import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { formatDate } from '@/common/utils/date.util';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';
import { useClosureQuery } from '@/queries/closure.queries';

import { ErrorScreen } from './ErrorScreen';

const ASK_EVERY_MS = 30_000;

/** Technical works. The game opens by itself as soon as they are over. */
export const Maintenance = () => {
  const { t, i18n } = useTranslation();
  const {
    data: closure,
    dataUpdatedAt,
    isSuccess,
    isFetching,
    refetch,
  } = useClosureQuery(ASK_EVERY_MS);
  const isOpen = isSuccess && !closure?.isClosed;

  useEffect(() => {
    if (isOpen) window.location.replace('/');
  }, [isOpen]);

  const message = i18n.language.startsWith('uk')
    ? closure?.messageUk
    : closure?.messageEn;

  const getTime = () => {
    if (!closure?.endsAt) return undefined;
    if (closure.endsAt <= dataUpdatedAt) return t('maintenance.late');

    const end = new Date(closure.endsAt);
    const isToday =
      end.toDateString() === new Date(dataUpdatedAt).toDateString();
    const time = formatDate(end, 'time');
    return t('maintenance.until', {
      time: isToday ? time : `${formatDate(end)}, ${time}`,
    });
  };

  return (
    <ErrorScreen
      title={t('maintenance.title')}
      text={message || t('maintenance.description')}
      note={getTime()}
    >
      <WoodyButton
        variant="green"
        onClick={() => refetch()}
        disabled={isFetching}
        label={t('maintenance.check')}
      />
    </ErrorScreen>
  );
};
