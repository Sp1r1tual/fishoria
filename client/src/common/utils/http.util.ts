import axios from 'axios';

/**
 * True when the server is at fault rather than the request: no response at
 * all (network down, timeout, server asleep) or a 5xx.
 */
export const isServerDownError = (error: unknown): boolean => {
  if (!axios.isAxiosError(error) || axios.isCancel(error)) return false;

  const status = error.response?.status;
  return !status || status >= 500;
};
