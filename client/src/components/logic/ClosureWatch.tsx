import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { leaveClosedGame } from '@/common/utils/closure.util';
import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { useClosureQuery } from '@/queries/closure.queries';
import { selectIsModerator } from '@/store/slices/authSlice';
import { addToast } from '@/store/slices/uiSlice';

const ASK_EVERY_MS = 60_000;
const MINUTE_MS = 60_000;
/** Longer than between two questions: one of them falls into this time. */
const LAST_CALL_MS = 2 * MINUTE_MS;
const TOAST_MS = 12_000;

/** Tells the player in time that the game is about to close. */
export const ClosureWatch = () => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const isModerator = useAppSelector(selectIsModerator);
  const { data: closure } = useClosureQuery(ASK_EVERY_MS);
  const told = useRef('');

  useEffect(() => {
    if (!closure) return;
    if (closure.isClosed) {
      if (!isModerator) leaveClosedGame();
      return;
    }

    const { startsAt, closesInMs } = closure;
    const warning = `${startsAt} ${closesInMs <= LAST_CALL_MS ? 'last' : 'first'}`;
    if (told.current === warning) return;
    told.current = warning;

    dispatch(
      addToast({
        type: 'warning',
        message: t('maintenance.soon', {
          minutes: Math.ceil(closesInMs / MINUTE_MS),
        }),
        duration: TOAST_MS,
      }),
    );
  }, [closure, dispatch, isModerator, t]);

  return null;
};
