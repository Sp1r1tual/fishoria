import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useAppDispatch } from '@/hooks/core/useAppStore';
import { addToast } from '@/store/slices/uiSlice';

import { HangingSign } from '../UI/Cabin/Cabin';

import lampImg from '@/assets/base/lamp.webp';

import styles from './Place.module.css';

type PlaceType = 'lake' | 'bags' | 'workbench' | 'smokehouse' | 'orders';

interface IPlaceProps {
  id: PlaceType;
  className?: string;
  children: ReactNode;
}

export function Place({ id, className = '', children }: IPlaceProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const playClick = useClickSound();

  const visit = () => {
    playClick();
    dispatch(addToast({ type: 'info', message: t(`base.${id}.notReady`) }));
  };

  return (
    <button
      type="button"
      className={`${styles.place} ${className}`}
      aria-label={t(`base.${id}.action`)}
      onClick={visit}
    >
      {children}
    </button>
  );
}

export function PlaceText({ id }: { id: PlaceType }) {
  const { t } = useTranslation();

  return (
    <>
      <h2>{t(`base.${id}.title`)}</h2>
      <p>{t(`base.${id}.text`)}</p>
      <b>{t('base.soon')}</b>
    </>
  );
}

interface IPlaceSignProps {
  id: PlaceType;
  className?: string;
}

export const PlaceSign = ({ id, className = '' }: IPlaceSignProps) => (
  <HangingSign className={`${styles.sign} ${className}`}>
    <PlaceText id={id} />
  </HangingSign>
);

export const Lamp = ({ className = '' }: { className?: string }) => (
  <div className={`${styles.lamp} ${styles.light} ${className}`} aria-hidden>
    <img src={lampImg} alt="" />
  </div>
);

/** The same evening light without the lamp: from the fire in the stove. */
export const Firelight = ({ className = '' }: { className?: string }) => (
  <span className={`${styles.light} ${className}`} aria-hidden />
);
