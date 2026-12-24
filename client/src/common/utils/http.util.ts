import axios from 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** The caller tells the player about a failure: no toast on top of it. */
    showsOwnErrors?: boolean;
  }
}

/**
 * True when the server is at fault rather than the request: no response at
 * all (network down, timeout, server asleep) or a 5xx.
 */
export const isServerDownError = (error: unknown): boolean => {
  if (!axios.isAxiosError(error) || axios.isCancel(error)) return false;

  const status = error.response?.status;
  return !status || status >= 500;
};

/** True for a request made with `showsOwnErrors`. */
export const isShownByCaller = (error: unknown): boolean =>
  axios.isAxiosError(error) && !!error.config?.showsOwnErrors;
