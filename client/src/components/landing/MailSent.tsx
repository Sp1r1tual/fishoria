import { Trans, useTranslation } from 'react-i18next';

import { DefaultButton } from '@/components/UI/buttons/DefaultButton/DefaultButton';

import { AuthMessage } from './AuthMessage';
import { ResendActivation } from './ResendActivation';

import styles from './AuthForm.module.css';

interface MailSentProps {
  letter: 'activation' | 'reset';
  email: string;
  onLogin: () => void;
}

export const MailSent = ({ letter, email, onLogin }: MailSentProps) => {
  const { t } = useTranslation();

  return (
    <AuthMessage icon="mail" title={t('landing.mailSent.title')}>
      <p className={styles.text}>
        <Trans
          t={t}
          i18nKey={`landing.mailSent.${letter}`}
          values={{ email }}
          components={{ mail: <strong className={styles.mail} /> }}
        />
      </p>
      <p className={styles.hint}>{t('landing.mailSent.spam')}</p>

      {letter === 'activation' && <ResendActivation email={email} />}

      <DefaultButton
        size="lg"
        type="button"
        className={styles.submit}
        playSound={false}
        onClick={onLogin}
      >
        {t('landing.auth.backToLogin')}
      </DefaultButton>
    </AuthMessage>
  );
};
