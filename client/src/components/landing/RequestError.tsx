import { useTranslation } from 'react-i18next';

import { getAuthErrorText } from '@/common/utils/auth-error.util';

import { AuthNotice } from './AuthNotice';

export const RequestError = ({ error }: { error: unknown }) => {
  const { t } = useTranslation();
  if (!error) return null;

  return <AuthNotice type="error">{getAuthErrorText(t, error)}</AuthNotice>;
};
