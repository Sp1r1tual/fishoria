import axios from 'axios';
import type { TFunction } from 'i18next';

import { isServerDownError } from './http.util';

const KEYS = 'landing.auth.errors.';

/**
 * The server answers with a translation key, for a ban with the reason after
 * `:::`. Everything else is an English note for developers.
 */
export const translateAuthMessage = (t: TFunction, message = ''): string => {
  const [key, ...reason] = message.split(':::');
  const text = key.startsWith(KEYS) ? t(key, { defaultValue: '' }) : '';
  if (!text) return t(`${KEYS}generic`);

  return reason.length > 0 ? `${text}: ${reason.join(':::')}` : text;
};

/** What to tell the player about a failed sign-in or registration. */
export const getAuthErrorText = (t: TFunction, error: unknown): string => {
  if (isServerDownError(error)) return t('common.serverUnavailable');
  if (!axios.isAxiosError<{ message?: string }>(error)) {
    return translateAuthMessage(t);
  }
  if (error.response?.status === 429) return t('error.tooManyRequests');

  return translateAuthMessage(t, error.response?.data?.message);
};

/** True when the server refused with this very reason. */
export const isAuthError = (error: unknown, reason: string): boolean =>
  axios.isAxiosError<{ message?: string }>(error) &&
  error.response?.data?.message === KEYS + reason;
