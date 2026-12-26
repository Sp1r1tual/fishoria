import { useTranslation } from 'react-i18next';

import type { MedalType } from '@/common/utils/fish.utils';

import bronze from '@/assets/medals/bronze.webp';
import gold from '@/assets/medals/gold.webp';
import silver from '@/assets/medals/silver.webp';

const PICTURES: Record<MedalType, string> = { bronze, silver, gold };

interface IMedalProps {
  medal: MedalType;
  className?: string;
}

/** What the weight of the fish is worth. */
export function Medal({ medal, className }: IMedalProps) {
  const { t } = useTranslation();

  return (
    <img
      src={PICTURES[medal]}
      width={150}
      height={195}
      className={className}
      style={{ height: 'auto' }}
      alt={t(`medals.${medal}`)}
      draggable={false}
    />
  );
}
