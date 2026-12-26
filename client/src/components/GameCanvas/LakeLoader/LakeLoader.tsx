import { useTranslation } from 'react-i18next';

import { useLingering } from '@/hooks/ui/useLingering';

import { StillLake } from '@/components/UI/LiveLake/StillLake';

import { getLakeById } from '@/common/configs/game';

import styles from './LakeLoader.module.css';

/** As long as the fading in the styles. */
const FADE_MS = 700;

interface ILakeLoaderProps {
  lakeId: string | null;
  isVisible: boolean;
}

export function LakeLoader({ lakeId, isVisible }: ILakeLoaderProps) {
  const { t } = useTranslation();
  const isShown = useLingering(isVisible, FADE_MS);

  if (!isShown) return null;

  const lake = lakeId ? getLakeById(lakeId) : undefined;

  return (
    <div
      className={`${styles.loader} ${isVisible ? '' : styles.leaving}`}
      role="status"
      aria-label={isVisible ? t('common.loading') : undefined}
    >
      {lake && <StillLake lake={lake} className={styles.view} />}

      <img src="/images/main_loading.webp" alt="" className={styles.ring} />
    </div>
  );
}
