import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getAudioContext, loadAudioBuffer } from '@/common/media/audio-engine';
import { TrackPlayer } from '@/common/media/audio-track-player';

import {
  INTRO_LENGTH,
  loadIntroStage,
  smoothstep,
  type IIntroStage,
} from './intro-stage';

import introMusic from '@/assets/intro/intro.mp3';

import styles from './StudioIntro.module.css';

/** Seconds of fading in over the loader and out over the menu. */
const FADE_IN = 0.6;
const FADE_OUT = 0.7;
/** The intro is a decoration: a slow connection goes without it. */
const MAX_WAIT_MS = 3000;
/** The picture jumps to the music only when it is this far behind. */
const MAX_LAG = 0.12;

interface IStudioIntroProps {
  /** Loads quietly until then. */
  isPlaying: boolean;
  /** Starts to fade out: what is under it is seen from now on. */
  onLeaving: () => void;
  onFinish: () => void;
}

const wait = (ms: number) =>
  new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));

/** The intro of Atmosphoria Software between the loader and the menu. */
export function StudioIntro({
  isPlaying,
  onLeaving,
  onFinish,
}: IStudioIntroProps) {
  const { t } = useTranslation();

  const hostRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Promise<IIntroStage | null> | null>(null);
  const isSkippedRef = useRef(false);
  const [isShown, setIsShown] = useState(false);

  const handleLeaving = useEffectEvent(onLeaving);
  const handleFinish = useEffectEvent(onFinish);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const controller = new AbortController();
    const stage = loadIntroStage(host, controller.signal).catch((error) => {
      console.warn('The intro is skipped:', error);
      return null;
    });
    stageRef.current = stage;
    // Into the browser's cache; decoded after the click, when there may be
    // an audio context.
    fetch(introMusic, { signal: controller.signal })
      .then((response) => response.blob())
      .catch(() => {});

    return () => {
      controller.abort();
      void stage.then((loaded) => loaded?.dispose());
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;

    const isCalm = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const music = new TrackPlayer({
      bus: 'music',
      loop: false,
      fadeInSec: 0,
      fadeOutSec: FADE_OUT,
    });
    let isActive = true;
    let frame = 0;

    const play = (stage: IIntroStage, hasMusic: boolean) => {
      const host = hostRef.current;
      const veil = veilRef.current;
      if (!host || !veil) return;

      setIsShown(true);
      isSkippedRef.current = false;
      // Below zero it only fades in.
      let time = -FADE_IN;
      let musicStartedAt: number | null = null;
      let isLeaving = false;
      let leavingTime = 0;
      let last = performance.now();

      const tick = (now: number) => {
        const passed = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        time += passed;

        if (hasMusic && musicStartedAt === null && time >= 0) {
          music.play(introMusic);
          musicStartedAt = getAudioContext().currentTime - time;
        } else if (musicStartedAt !== null) {
          // The picture follows the music, but never waits for it: the
          // audio may be stopped by a call or by the browser.
          const lag = getAudioContext().currentTime - musicStartedAt - time;
          time += lag > MAX_LAG ? lag : Math.max(lag, -MAX_LAG) * 0.03;
        }

        if (time < INTRO_LENGTH) stage.draw(Math.max(0, time), isCalm);
        veil.style.opacity = String(
          time < 2 ? 1 - smoothstep(0, 1.1, time) : smoothstep(10.9, 12, time),
        );

        const isOver = time >= INTRO_LENGTH || isSkippedRef.current;
        if (isLeaving) {
          // By frames and not by the clock: the menu takes a while to appear
          // and would eat up the fading.
          leavingTime += passed;
        } else if (isOver) {
          isLeaving = true;
          music.stop();
          handleLeaving();
        }

        const fadedOut = smoothstep(0, FADE_OUT, leavingTime);
        host.style.opacity = String(
          smoothstep(-FADE_IN, 0, time) * (1 - fadedOut),
        );

        if (fadedOut === 1) handleFinish();
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    const isMusicReady = loadAudioBuffer(introMusic).then(
      () => true,
      () => false,
    );
    void Promise.all([
      Promise.race([stageRef.current, wait(MAX_WAIT_MS)]),
      Promise.race([isMusicReady, wait(MAX_WAIT_MS)]),
    ]).then(([stage, hasMusic]) => {
      if (!isActive) return;
      if (stage) {
        play(stage, hasMusic === true);
      } else {
        handleLeaving();
        handleFinish();
      }
    });

    return () => {
      isActive = false;
      cancelAnimationFrame(frame);
      music.stop();
    };
  }, [isPlaying]);

  useEffect(() => {
    if (!isShown) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') isSkippedRef.current = true;
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isShown]);

  return (
    <div
      ref={hostRef}
      className={`${styles.intro} ${isShown ? '' : styles.waiting}`}
    >
      <div ref={veilRef} className={styles.veil} />
      {/* A click and not a press: the same tap must not reach the menu. */}
      {isShown && (
        <button
          type="button"
          autoFocus
          className={styles.skip}
          aria-label={t('preloader.skipIntro')}
          onClick={() => {
            isSkippedRef.current = true;
          }}
        />
      )}
    </div>
  );
}
