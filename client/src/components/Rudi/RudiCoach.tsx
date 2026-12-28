import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { usePlayerQuery } from '@/queries/player.queries';

import { resolveEquippedGear } from '@/common/utils/gear.util';
import { hasCaughtFish } from '@/common/utils/lake-stats.util';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import { RudiPortrait, type RudiMoodType } from './RudiPortrait';
import { useRudi, type RudiLineType } from './useRudi';
import { useRudiSide } from './useRudiSide';

import styles from './RudiCoach.module.css';

const PRAISE_MS = 9000;

const MOODS: Record<RudiLineType, RudiMoodType> = {
  hello: 'calm',
  cast: 'calm',
  wait: 'calm',
  waitLure: 'calm',
  early: 'sad',
  bite: 'alert',
  hold: 'alert',
  dontTap: 'alert',
  ease: 'alert',
  resume: 'alert',
  late: 'sad',
  weak: 'sad',
  slack: 'sad',
  strain: 'sad',
  heavy: 'sad',
  praise: 'happy',
};

interface IRudiCoachProps {
  sceneRef: React.RefObject<LakeScene | null>;
}

interface IRudiLessonProps extends IRudiCoachProps {
  isSpinning: boolean;
  hasFish: boolean;
}

function RudiLesson({ sceneRef, isSpinning, hasFish }: IRudiLessonProps) {
  const { t } = useTranslation();

  const lesson = useRudi(isSpinning);
  const line = hasFish ? 'praise' : lesson;

  const coachRef = useRef<HTMLDivElement>(null);
  const { side, isLeaving } = useRudiSide(coachRef, sceneRef);

  const className = [
    styles.coach,
    styles[side],
    isSpinning ? styles.aside : '',
    isLeaving ? styles.leaving : '',
  ].join(' ');

  return (
    <div ref={coachRef} className={className}>
      <p key={line} className={styles.bubble} role="status">
        {t(`rudi.${line}`)}
      </p>
      <div className={styles.cat}>
        <RudiPortrait mood={MOODS[line]} />
      </div>
    </div>
  );
}

/** The cat teaches until the first fish, praises it and goes away. */
export function RudiCoach({ sceneRef }: IRudiCoachProps) {
  const { data: player } = usePlayerQuery();

  const hasFish = !!player && hasCaughtFish(player);
  const [isNeeded, setIsNeeded] = useState(!!player && !hasFish);

  useEffect(() => {
    if (!hasFish || !isNeeded) return;
    const timer = setTimeout(() => setIsNeeded(false), PRAISE_MS);
    return () => clearTimeout(timer);
  }, [hasFish, isNeeded]);

  if (!player || !isNeeded) return null;

  return (
    <RudiLesson
      sceneRef={sceneRef}
      isSpinning={resolveEquippedGear(player).rod?.rodCategory === 'spinning'}
      hasFish={hasFish}
    />
  );
}
