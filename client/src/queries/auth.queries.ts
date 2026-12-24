import { useMutation, useQuery } from '@tanstack/react-query';

import type { ILoginData, ILoginResponse, IRegisterData } from '@/common/types';

import { AuthService } from '@/services/auth.service';

export const useLoginMutation = (onSuccess: (data: ILoginResponse) => void) =>
  useMutation({
    mutationFn: (data: ILoginData) =>
      AuthService.login(data).then((res) => res.data),
    onSuccess,
  });

export const useRegisterMutation = (onSuccess: (email: string) => void) =>
  useMutation({
    mutationFn: (data: IRegisterData) =>
      AuthService.register(data).then((res) => res.data),
    onSuccess: (_data, { email }) => onSuccess(email),
  });

export const useResendActivationMutation = () =>
  useMutation({
    mutationFn: ({ email, language }: { email: string; language: string }) =>
      AuthService.resendActivation(email, language).then((res) => res.data),
  });

export const useForgotPasswordMutation = (onSuccess: (email: string) => void) =>
  useMutation({
    mutationFn: ({ email, language }: { email: string; language: string }) =>
      AuthService.forgotPassword(email, language).then((res) => res.data),
    onSuccess: (_data, { email }) => onSuccess(email),
  });

/** Whose password a link from a letter changes; an error for a dead link. */
export const useResetTokenQuery = (token: string) =>
  useQuery({
    queryKey: ['auth', 'reset-token', token],
    queryFn: () => AuthService.verifyResetToken(token).then((res) => res.data),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  });

export const useResetPasswordMutation = (onSuccess: () => void) =>
  useMutation({
    mutationFn: (data: { token: string; password: string }) =>
      AuthService.resetPassword(data).then((res) => res.data),
    onSuccess,
  });
