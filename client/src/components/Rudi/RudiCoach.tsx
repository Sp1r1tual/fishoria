import { useEffect, useRef, useState } from 'react';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { useIsPortrait } from '@/hooks/ui/useIsPortrait';

import { resolveEquippedGear } from '@/common/utils/gear.util';

import { GameEvents } from '@/game/engine/GameEvents';
import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import { RudiFigure } from './RudiFigure';
import type { RudiMoodType } from './RudiPortrait';
import { RudiRing } from './RudiRing';
import { useRudiProgress } from './rudi-progress';
import { useRudi, type RudiLineType } from './useRudi';
import { useRudiSide } from './useRudiSide';

import styles from './RudiCoach.module.css';

const NEWS_MS = 12000;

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
};

type NewsType = 'praise' | 'praiseFree' | 'soldAtLake';

/** Where he sends the player after the first fish. */
const NEWS: Record<NewsType, { mood: RudiMoodType; target: string }> = {
  praise: { mood: 'happy', target: '#hud-keepnet' },
  praiseFree: { mood: 'happy', target: '#hud-exit' },
  soldAtLake: { mood: 'calm', target: '#hud-exit' },
};

interface IRudiCoachProps {
  sceneRef: React.RefObject<LakeScene | null>;
}

interface IRudiLessonProps extends IRudiCoachProps {
  isSpinning: boolean;
  news: NewsType | null;
}

function RudiLesson({ sceneRef, isSpinning, news }: IRudiLessonProps) {
  const lesson = useRudi(isSpinning);
  const isPortrait = useIsPortrait();

  const coachRef = useRef<HTMLDivElement>(null);
  const { side, isLeaving } = useRudiSide(coachRef, sceneRef);

  const className = [
    styles.coach,
    side === 'left' ? styles.left : '',
    isSpinning ? styles.aside : '',
    isLeaving ? styles.leaving : '',
  ].join(' ');

  return (
    <>
      {news && !isPortrait && <RudiRing target={NEWS[news].target} />}
      <RudiFigure
        ref={coachRef}
        className={className}
        line={news ?? lesson}
        mood={news ? NEWS[news].mood : MOODS[lesson]}
        side={side}
      />
    </>
  );
}

/** At a lake the cat teaches until the first fish, and says where to go on. */
export function RudiCoach({ sceneRef }: IRudiCoachProps) {
  const { player, lesson } = useRudiProgress();
  const isLakeOpen = useAppSelector((s) => s.ui.screen === 'game');

  const [lastLesson, setLastLesson] = useState(lesson);
  const [news, setNews] = useState<NewsType | null>(null);

  if (lesson !== lastLesson) {
    setLastLesson(lesson);
    if (lesson && lastLesson === 'fish') {
      setNews(lesson === 'sell' ? 'praise' : 'praiseFree');
    } else {
      setNews(lesson && lastLesson === 'sell' ? 'soldAtLake' : null);
    }
  }

  // Then he does not stand between the player and the water.
  useEffect(() => {
    if (!news || !isLakeOpen) return;
    const timer = setTimeout(() => setNews(null), NEWS_MS);
    const stopPhase = GameEvents.on('phase', (phase) => {
      if (phase === 'waiting') setNews(null);
    });
    return () => {
      clearTimeout(timer);
      stopPhase();
    };
  }, [news, isLakeOpen]);

  if (!player || (lesson !== 'fish' && !news)) return null;

  return (
    <RudiLesson
      sceneRef={sceneRef}
      isSpinning={resolveEquippedGear(player).rod?.rodCategory === 'spinning'}
      news={news}
    />
  );
}
