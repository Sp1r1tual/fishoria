import axios from 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    showsOwnErrors?: boolean;
  }
}

export const isServerDownError = (error: unknown): boolean => {
  if (!axios.isAxiosError(error) || axios.isCancel(error)) return false;

  const status = error.response?.status;
  return !status || status >= 500;
};

export const isRejectedRequest = (error: unknown): boolean =>
  axios.isAxiosError(error) && error.response?.status === 400;

export const isShownByCaller = (error: unknown): boolean =>
  axios.isAxiosError(error) && !!error.config?.showsOwnErrors;
