import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { usePlayerQuery } from '@/queries/player.queries';

import { resolveEquippedGear } from '@/common/utils/gear.util';
import { hasCaughtFish } from '@/common/utils/lake-stats.util';

import { RudkoPortrait, type RudkoMoodType } from './RudkoPortrait';
import { useRudko, type RudkoLineType } from './useRudko';

import styles from './RudkoCoach.module.css';

const PRAISE_MS = 9000;

const MOODS: Record<RudkoLineType, RudkoMoodType> = {
  cast: 'calm',
  wait: 'calm',
  waitLure: 'calm',
  early: 'sad',
  bite: 'alert',
  hold: 'alert',
  dontTap: 'alert',
  ease: 'alert',
  late: 'sad',
  weak: 'sad',
  slack: 'sad',
  strain: 'sad',
  heavy: 'sad',
  praise: 'happy',
};

/** The cat teaches until the first fish, praises it and goes away. */
export function RudkoCoach() {
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();

  const hasFish = !!player && hasCaughtFish(player);
  const [isNeeded, setIsNeeded] = useState(!!player && !hasFish);

  const isSpinning =
    !!player && resolveEquippedGear(player).rod?.rodCategory === 'spinning';
  const lesson = useRudko(isSpinning);
  const line = hasFish ? 'praise' : lesson;

  useEffect(() => {
    if (!hasFish || !isNeeded) return;
    const timer = setTimeout(() => setIsNeeded(false), PRAISE_MS);
    return () => clearTimeout(timer);
  }, [hasFish, isNeeded]);

  if (!isNeeded) return null;

  return (
    <div className={`${styles.coach} ${isSpinning ? styles.aside : ''}`}>
      <p key={line} className={styles.bubble} role="status">
        {t(`rudko.${line}`)}
      </p>
      <div className={styles.cat}>
        <RudkoPortrait mood={MOODS[line]} />
      </div>
    </div>
  );
}
