import type { AxiosInstance } from 'axios';

import {
  isGameClosedError,
  leaveClosedGame,
} from '@/common/utils/closure.util';

export const closureInterceptors = (axiosInstance: AxiosInstance) => {
  axiosInstance.interceptors.response.use(undefined, (error: unknown) => {
    if (isGameClosedError(error)) leaveClosedGame();
    return Promise.reject(error);
  });
};
