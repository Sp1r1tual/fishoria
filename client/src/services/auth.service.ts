import type { ILoginData, ILoginResponse, IRegisterData } from '@/common/types';

import { $mainApi } from '@/http/axios';

/** The forms show these failures next to their fields. */
const OWN_ERRORS = { showsOwnErrors: true };

export class AuthService {
  static async register(data: IRegisterData) {
    const response = await $mainApi.post('/auth/register', data, OWN_ERRORS);
    return response;
  }

  static async login(data: ILoginData) {
    const response = await $mainApi.post<ILoginResponse>(
      '/auth/login',
      data,
      OWN_ERRORS,
    );
    return response;
  }

  /** `language`: the one a new account gets. */
  static googleLogin(language: string) {
    sessionStorage.removeItem('loggedOut');

    window.location.href = `${import.meta.env.VITE_API_URL}/auth/google?lang=${language}`;
  }

  static async logout() {
    const response = await $mainApi.post<{ success: boolean; message: string }>(
      '/auth/logout',
    );
    return response;
  }

  static async refresh() {
    const response = await $mainApi.post<{ success: boolean }>('/auth/refresh');
    return response;
  }

  static async resendActivation(email: string, language?: string) {
    const response = await $mainApi.post<{ success: boolean; message: string }>(
      '/auth/resend-activation',
      { email, language },
      OWN_ERRORS,
    );
    return response;
  }

  static async forgotPassword(email: string, language?: string) {
    const response = await $mainApi.post<{ message: string }>(
      '/auth/forgot-password',
      { email, language },
      OWN_ERRORS,
    );
    return response;
  }

  static async resetPassword(data: { token: string; password: string }) {
    const response = await $mainApi.post<{ success: boolean; message: string }>(
      '/auth/reset-password',
      data,
      OWN_ERRORS,
    );
    return response;
  }

  static async verifyResetToken(token: string) {
    const response = await $mainApi.post<{ sub: string; email: string }>(
      '/auth/verify-reset-token',
      { token },
      OWN_ERRORS,
    );
    return response;
  }
}
