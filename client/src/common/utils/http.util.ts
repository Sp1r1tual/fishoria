import axios from 'axios';

import { isGameClosedError } from './closure.util';

declare module 'axios' {
  interface AxiosRequestConfig {
    showsOwnErrors?: boolean;
  }
}

export const isServerDownError = (error: unknown): boolean => {
  if (!axios.isAxiosError(error) || axios.isCancel(error)) return false;
  // The server is fine: the player is on the way to the page about the works.
  if (isGameClosedError(error)) return false;

  const status = error.response?.status;
  return !status || status >= 500;
};

export const isRejectedRequest = (error: unknown): boolean =>
  axios.isAxiosError(error) && error.response?.status === 400;

export const isShownByCaller = (error: unknown): boolean =>
  axios.isAxiosError(error) && !!error.config?.showsOwnErrors;
