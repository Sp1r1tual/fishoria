import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import type { AuthModeType, ILoginResponse } from '@/common/types';

import { DefaultButton } from '@/components/UI/buttons/DefaultButton/DefaultButton';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { setUser } from '@/store/slices/authSlice';
import { translateAuthMessage } from '@/common/utils/auth-error.util';

import { AuthNotice } from './AuthNotice';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { GoogleButton } from './GoogleButton';
import { LegalNotice } from './LegalNotice';
import { LoginForm, type LinkResultType } from './LoginForm';
import { MailSent } from './MailSent';
import { RegisterForm } from './RegisterForm';

import styles from './AuthForm.module.css';

interface AuthBoxProps {
  mode: AuthModeType;
  onModeChange: (mode: AuthModeType) => void;
}

/** What the page was opened with, by a letter or by Google. */
const LINK_PARAMS = ['error', 'activated', 'activationError'] as const;

const readLinkResult = (params: URLSearchParams): LinkResultType | null => {
  if (params.get('activated') === 'true') return 'activated';
  if (params.get('activationError') === 'true') return 'activationError';
  return null;
};

const focusForm = (box: HTMLElement | null) => {
  const canType = window.matchMedia('(pointer: fine)').matches;
  const target =
    (canType && box?.querySelector('input')) ||
    box?.querySelector('h2') ||
    box?.querySelector('button');
  target?.focus();
};

export const AuthBox = ({ mode, onModeChange }: AuthBoxProps) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const boxRef = useRef<HTMLElement>(null);
  const shownModeRef = useRef(mode);
  const [email, setEmail] = useState('');
  const [letter, setLetter] = useState<'activation' | 'reset'>('activation');

  // Said once: neither a reload nor a way back to the form repeats it.
  const [googleError, setGoogleError] = useState(() =>
    searchParams.get('error'),
  );
  const [linkResult, setLinkResult] = useState(() =>
    readLinkResult(searchParams),
  );
  const [noticeMode, setNoticeMode] = useState(mode);
  if (noticeMode !== mode) {
    setNoticeMode(mode);
    setGoogleError(null);
    setLinkResult(null);
  }

  useEffect(() => {
    if (!LINK_PARAMS.some((name) => searchParams.has(name))) return;
    const rest = new URLSearchParams(searchParams);
    LINK_PARAMS.forEach((name) => rest.delete(name));
    setSearchParams(rest, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (shownModeRef.current === mode) return;
    shownModeRef.current = mode;
    focusForm(boxRef.current);
  }, [mode]);

  const handleLogin = ({ user }: ILoginResponse) => {
    sessionStorage.removeItem('loggedOut');
    localStorage.setItem('hasSession', 'true');
    dispatch(setUser(user));
    navigate('/', { replace: true });
  };

  const handleMailSent = (kind: typeof letter) => (address: string) => {
    setEmail(address);
    setLetter(kind);
    onModeChange('mailSent');
  };

  return (
    <section
      ref={boxRef}
      className={styles.card}
      aria-label={t('landing.auth.ariaLabel')}
    >
      {mode === 'selection' && (
        <div className={`${styles.form} fade-in`}>
          {googleError && (
            <AuthNotice type="error">
              {translateAuthMessage(t, googleError)}
            </AuthNotice>
          )}
          <div className={styles.welcome}>
            <h2 className={styles.title}>{t('landing.auth.title')}</h2>
            <p>{t('landing.auth.free')}</p>
          </div>

          <DefaultButton
            size="lg"
            playSound={false}
            onClick={() => onModeChange('register')}
          >
            {t('landing.auth.register')}
          </DefaultButton>
          <GoogleButton />

          <DefaultButton
            variant="secondary"
            size="lg"
            playSound={false}
            onClick={() => onModeChange('login')}
          >
            {t('landing.auth.login')}
          </DefaultButton>
          <LegalNotice />
        </div>
      )}

      {mode === 'login' && (
        <LoginForm
          email={email}
          linkResult={linkResult}
          onBack={() => onModeChange('selection')}
          onForgotPassword={(address) => {
            setEmail(address);
            onModeChange('forgot');
          }}
          onRegister={() => onModeChange('register')}
          onSuccess={handleLogin}
        />
      )}

      {mode === 'register' && (
        <RegisterForm
          onBack={() => onModeChange('selection')}
          onLogin={() => onModeChange('login')}
          onSuccess={handleMailSent('activation')}
        />
      )}

      {mode === 'forgot' && (
        <ForgotPasswordForm
          email={email}
          onBack={() => onModeChange('login')}
          onSuccess={handleMailSent('reset')}
        />
      )}

      {mode === 'mailSent' && (
        <MailSent
          letter={letter}
          email={email}
          onLogin={() => onModeChange('login')}
        />
      )}
    </section>
  );
};
