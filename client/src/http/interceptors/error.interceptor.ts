import type { AxiosInstance, AxiosError } from 'axios';
import i18n from '@/i18n';

import { isGameClosedError } from '@/common/utils/closure.util';
import { isShownByCaller } from '@/common/utils/http.util';
import { store } from '@/store/store';
import { addToast, setNetworkOffline } from '@/store/slices/uiSlice';

/**
 * The server answers with a translation key, or with an English text meant
 * for developers: the player must not see the latter.
 */
const getErrorMessage = (status: number, message?: string): string => {
  if (status >= 500) return i18n.t('common.serverUnavailable');
  return i18n.t(message && i18n.exists(message) ? message : 'errors.unknown');
};

export const errorInterceptors = (axiosInstance: AxiosInstance) => {
  axiosInstance.interceptors.response.use(
    (response) => {
      const state = store.getState();
      if (state.ui.isNetworkOffline) {
        store.dispatch(setNetworkOffline(false));
        store.dispatch(
          addToast({ type: 'success', message: i18n.t('network.restored') }),
        );
      }
      return response;
    },
    (error: AxiosError<{ message?: string }>) => {
      const status = error.response?.status;
      const url = error.config?.url || '';

      if (
        status === 401 ||
        status === 403 ||
        url.includes('/auth/refresh') ||
        isShownByCaller(error) ||
        isGameClosedError(error)
      ) {
        return Promise.reject(error);
      }

      if (status === 429) {
        store.dispatch(
          addToast({
            type: 'error',
            message: i18n.t(
              'error.tooManyRequests',
              'Too many requests. Please try again later.',
            ),
          }),
        );
      } else if (error.response) {
        store.dispatch(
          addToast({
            type: 'error',
            message: getErrorMessage(
              error.response.status,
              error.response.data?.message,
            ),
          }),
        );
      } else if (
        error.code === 'ERR_NETWORK' ||
        (!error.response && error.request)
      ) {
        store.dispatch(setNetworkOffline(true));
      }

      return Promise.reject(error);
    },
  );
};
