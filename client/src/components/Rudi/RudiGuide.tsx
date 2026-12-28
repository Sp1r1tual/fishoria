import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { RudiFigure } from './RudiFigure';
import type { RudiMoodType } from './RudiPortrait';
import { RudiRing } from './RudiRing';
import { hasFishToSell, useRudiProgress } from './rudi-progress';
import { findTarget, getBox, isPageCovered, watchPage } from './rudi-target';
import {
  chooseCorner,
  getPlace,
  getTourStep,
  type CornerType,
  type ITourStep,
  type PlaceType,
  type TourLineType,
} from './rudi-tour';

import styles from './RudiGuide.module.css';

const MOODS: Partial<Record<TourLineType, RudiMoodType>> = {
  lockedLake: 'alert',
  afterSale: 'happy',
  bye: 'happy',
};

/** What the player has learnt shows in the profile, whoever pressed what. */
function useNewSkills(place: PlaceType | null) {
  const { player, progress, learn } = useRudiProgress();
  const beforeRef = useRef<{ money: number; hasFish: boolean }>(undefined);

  useEffect(() => {
    if (!player || !progress || progress.isOver) return;

    const { money } = player;
    const hasFish = hasFishToSell(player);
    const before = beforeRef.current;
    beforeRef.current = { money, hasFish };
    if (!before) return;

    const isNew = (skill: 'sell' | 'buy') => !progress.done.includes(skill);
    if (before.hasFish && !hasFish && money > before.money && isNew('sell')) {
      learn('sell');
    } else if (place === 'shop' && money < before.money && isNew('buy')) {
      learn('buy');
    }
  });
}

/** The bar about cookies says how high it is. */
const getBottomBar = () =>
  parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--bottom-bar'),
  ) || 0;

interface IGuideStepProps {
  step: ITourStep;
  onAnswer: () => void;
}

function GuideStep({ step, onAnswer }: IGuideStepProps) {
  const figureRef = useRef<HTMLDivElement>(null);
  const [corner, setCorner] = useState<CornerType>('bottomRight');
  const [isSeen, setIsSeen] = useState(false);
  const [isDisabled, setIsDisabled] = useState(false);

  const { target, ifDisabled } = step;
  const shown = (isDisabled && ifDisabled) || step;

  useEffect(() => {
    let scrolledTo: HTMLElement | null = null;

    return watchPage(() => {
      const isOff = !!target && !!findTarget(target)?.matches(':disabled');
      const selector = (isOff && ifDisabled?.target) || target;
      const element = selector ? findTarget(selector) : null;

      setIsDisabled(isOff);
      setIsSeen(selector ? !!element : !isPageCovered());
      if (!element) return;

      const box = getBox(element);
      const bottomBar = getBottomBar();
      const isOnScreen =
        box.top >= 0 && box.bottom <= window.innerHeight - bottomBar;
      if (element !== scrolledTo) {
        // Once: then the page belongs to the player.
        scrolledTo = element;
        if (!isOnScreen) {
          element.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      }

      const figure = figureRef.current;
      if (!figure) return;
      setCorner((now) =>
        chooseCorner(now, {
          size: { width: figure.offsetWidth, height: figure.offsetHeight },
          screen: { width: window.innerWidth, height: window.innerHeight },
          bottomBar,
          target: box,
        }),
      );
    });
  }, [target, ifDisabled]);

  if (!isSeen) return null;

  return (
    <>
      {shown.target && <RudiRing target={shown.target} isDimmedAround />}
      <RudiFigure
        key={corner}
        ref={figureRef}
        className={`${styles.guide} ${styles[corner]}`}
        line={shown.line}
        mood={MOODS[shown.line] ?? 'calm'}
        side={corner.endsWith('Left') ? 'left' : 'right'}
        isBeside
        answer={shown.answer}
        onAnswer={onAnswer}
      />
    </>
  );
}

/** Rudi leads a newcomer through the game: one button, one short line. */
export function RudiGuide() {
  const { pathname } = useLocation();
  const screen = useAppSelector((s) => s.ui.screen);
  const place = getPlace(pathname, screen);
  const { progress, lesson, learn, stop } = useRudiProgress();
  useNewSkills(place);

  // Before the greeting there is nothing to lead through.
  const step = progress && lesson ? getTourStep(lesson, place) : undefined;
  if (!step) return null;

  return (
    <GuideStep
      key={`${place}-${step.line}`}
      step={step}
      onAnswer={() => (step.answer === 'thanks' ? stop() : learn('gear'))}
    />
  );
}
