import axios, { AxiosError } from 'axios';
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';

import type { IUser } from '@/common/types';

import { store } from '@/store/store';
import { setUser, clearAuth } from '@/store/slices/authSlice';

/**
 * Requests that work without a session. A 401 to them is their own answer
 * (a wrong password, an old link in a letter): there is nothing to refresh.
 */
const isAuthRequest = (url = ''): boolean => url.includes('/auth/');

const authAxios = axios.create();

const getXsrfHeaders = (): Record<string, string> => {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
  if (match?.[1]) {
    return { 'x-xsrf-token': decodeURIComponent(match[1]) };
  }
  return {};
};

const isBanResponse = (error: AxiosError): string | false => {
  if (error.response?.status !== 403) return false;

  const data = error.response?.data as { message?: string } | undefined;

  if (data?.message?.startsWith('ACCOUNT_BANNED')) {
    const parts = data.message.split(':::');
    return parts.length > 1 ? parts[1] : 'No reason provided';
  }

  return false;
};

const handleBanDetected = (reason: string) => {
  localStorage.removeItem('hasSession');
  localStorage.removeItem('authExpiry');
  localStorage.removeItem('fishoria_settings');
  localStorage.removeItem('fishing_session_data');
  store.dispatch(clearAuth());
  sessionStorage.setItem('banned', 'true');
  if (reason) {
    sessionStorage.setItem('ban_reason', reason);
  }
  window.location.replace('/welcome');
};

const REFRESH_LOCK = 'fishoria-auth-refresh';

/**
 * Runs the task in one tab at a time. The tabs share the refresh cookie and it
 * works only once: with two refreshes at the same time the second would be
 * rejected, and that answer clears the cookies for every tab.
 */
const withRefreshLock = async (task: () => Promise<void>): Promise<void> => {
  // Web Locks need HTTPS (or localhost) and a browser from 2022 or later.
  if (!navigator.locks) return task();
  await navigator.locks.request(REFRESH_LOCK, task);
};

/** True if the session was renewed after `previousExpiry` was read. */
const isRefreshedByOtherTab = (previousExpiry: string | null): boolean => {
  const expiry = localStorage.getItem('authExpiry');
  return (
    expiry !== null &&
    expiry !== previousExpiry &&
    parseInt(expiry, 10) > Date.now() + 15000
  );
};

let refreshPromise: Promise<void> | null = null;

const refreshToken = async (): Promise<void> => {
  if (store.getState().auth.isLoggedOut) {
    throw new Error('User has logged out');
  }

  if (!refreshPromise) {
    const previousExpiry = localStorage.getItem('authExpiry');

    refreshPromise = withRefreshLock(async () => {
      if (isRefreshedByOtherTab(previousExpiry)) return;

      try {
        const refreshResponse = await authAxios.post<{
          user: IUser;
          expiresIn: number;
        }>(
          `${import.meta.env.VITE_API_URL}/auth/refresh`,
          {},
          { withCredentials: true, headers: getXsrfHeaders() },
        );

        const user = refreshResponse.data.user;
        store.dispatch(setUser(user));

        if (
          refreshResponse.data &&
          typeof refreshResponse.data === 'object' &&
          'expiresIn' in refreshResponse.data
        ) {
          const expiresAt =
            Date.now() + (refreshResponse.data.expiresIn as number);
          localStorage.setItem('authExpiry', expiresAt.toString());
        }
      } catch (error) {
        const isAxiosError = axios.isAxiosError(error);

        if (isAxiosError) {
          const banReason = isBanResponse(error);
          if (banReason !== false) {
            handleBanDetected(banReason);
            throw error;
          }
        }

        const status = isAxiosError ? error.response?.status : null;

        if (status === 401 || status === 403) {
          localStorage.removeItem('hasSession');
          localStorage.removeItem('authExpiry');
          store.dispatch(clearAuth());
        }

        throw error;
      }
    }).finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

const authInterceptors = (axiosInstance: AxiosInstance) => {
  axiosInstance.interceptors.request.use(
    async (config) => {
      if (!config.url || isAuthRequest(config.url)) return config;

      const authExpiry = localStorage.getItem('authExpiry');
      if (authExpiry && !store.getState().auth.isLoggedOut) {
        const expiresAt = parseInt(authExpiry, 10);
        const now = Date.now();

        if (now > expiresAt - 15000) {
          try {
            await refreshToken();
          } catch {
            // Ignore proactive refresh failures, let the request proceed
          }
        }
      }

      return config;
    },
    (error) => Promise.reject(error),
  );

  axiosInstance.interceptors.response.use(
    (response: AxiosResponse) => {
      if (
        response.data &&
        typeof response.data === 'object' &&
        'expiresIn' in response.data
      ) {
        const expiresAt = Date.now() + (response.data.expiresIn as number);
        localStorage.setItem('authExpiry', expiresAt.toString());
        localStorage.setItem('hasSession', 'true');
      }
      return response;
    },
    async (
      error: AxiosError & {
        config?: AxiosRequestConfig & { _retry?: boolean };
      },
    ) => {
      const originalRequest = error.config;

      if (
        !originalRequest ||
        !error.response ||
        isAuthRequest(originalRequest.url)
      ) {
        return Promise.reject(error);
      }

      const banReason = isBanResponse(error);
      if (banReason !== false) {
        handleBanDetected(banReason);
        return Promise.reject(error);
      }

      // Only the own profile: a 404 for someone else's profile (e.g. a
      // deleted player opened from chat) says nothing about this session.
      const isOwnProfileRequest = /\/player\/profile\/?(\?|$)/.test(
        originalRequest.url ?? '',
      );
      if (error.response.status === 404 && isOwnProfileRequest) {
        localStorage.removeItem('hasSession');
        localStorage.removeItem('authExpiry');
        store.dispatch(clearAuth());
        return Promise.reject(error);
      }

      if (error.response.status === 401 && !originalRequest._retry) {
        if (store.getState().auth.isLoggedOut) {
          return Promise.reject(error);
        }

        originalRequest._retry = true;

        try {
          await refreshToken();
          return axiosInstance(originalRequest);
        } catch (refreshError) {
          return Promise.reject(refreshError);
        }
      }

      return Promise.reject(error);
    },
  );
};

export { authInterceptors, refreshToken };
