import { useTranslation } from 'react-i18next';

import type { IPlayerProfile } from '@/common/types';

import {
  getWeakestPart,
  isWornOut,
  resolveEquippedGear,
} from '@/common/utils/gear.util';
import { formatDecimal } from '@/common/utils/number.util';

import styles from './Gear.module.css';

const PARTS = ['rod', 'reel', 'line', 'hook'] as const;

/** Whether the player can fish with what is chosen, and how big a fish. */
export function GearSummary({ player }: { player: IPlayerProfile }) {
  const { t } = useTranslation();

  const gear = resolveEquippedGear(player);
  const lacking = PARTS.filter((part) => !gear[part]);
  const broken = PARTS.map((part) => gear[part]).find(
    (item) => item && isWornOut(item),
  );
  const weakest = getWeakestPart(player);
  const isEven = PARTS.every(
    (part) => gear[part]?.maxWeight === weakest?.maxWeight,
  );
  const getName = (itemId: string) => t(`gear_items.${itemId}.name`);

  const problem =
    lacking.length > 0
      ? t('gear.lacks', {
          names: lacking
            .map((part) => t(`gear.${part}`).toLowerCase())
            .join(', '),
        })
      : broken && t('gear.brokenPart', { name: getName(broken.itemId) });

  return (
    <p
      id="gear-summary"
      className={`panel ${styles.summary} ${problem ? styles.summary_bad : ''}`}
    >
      {problem || (
        <>
          <b>{t('gear.holds', { value: formatDecimal(gear.maxWeight) })}</b>
          {weakest && !isEven && (
            <span>{t('gear.weakest', { name: getName(weakest.itemId) })}</span>
          )}
        </>
      )}
    </p>
  );
}
