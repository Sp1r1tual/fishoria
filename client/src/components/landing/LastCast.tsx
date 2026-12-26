import { useTranslation } from 'react-i18next';

import { DefaultButton } from '@/components/UI/buttons/DefaultButton/DefaultButton';

import styles from './LastCast.module.css';

interface LastCastProps {
  onPlay: () => void;
}

export const LastCast = ({ onPlay }: LastCastProps) => {
  const { t } = useTranslation();

  return (
    <section className={styles.cast} aria-labelledby="last-cast">
      <h2 id="last-cast">{t('landing.lastCast.title')}</h2>
      <p>{t('landing.lastCast.text')}</p>
      <DefaultButton size="lg" playSound={false} onClick={onPlay}>
        {t('landing.lastCast.button')}
      </DefaultButton>
    </section>
  );
};
