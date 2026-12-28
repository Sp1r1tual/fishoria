import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
} from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { updateSettings } from '@/store/slices/settingsSlice';
import { addToast } from '@/store/slices/uiSlice';

import { GameEvents } from '@/game/engine/GameEvents';
import { TimeManager } from '@/game/managers/TimeManager';

import { WeatherPicker } from './WeatherPicker';

import styles from './TimePlayer.module.css';

const DAY_MINUTES = 24 * 60;
const STEP = 5;
const HOURS = [0, 6, 12, 18, 24];

const KEY_STEPS: Record<string, number> = {
  ArrowDown: 15,
  ArrowRight: 15,
  ArrowUp: -15,
  ArrowLeft: -15,
  PageDown: 60,
  PageUp: -60,
  Home: -DAY_MINUTES,
  End: DAY_MINUTES,
};

const getMinute = () => {
  const now = TimeManager.getTime('game');
  return now.getUTCHours() * 60 + now.getUTCMinutes();
};

const twoDigits = (value: number) => String(value).padStart(2, '0');

interface ITimePlayerProps {
  onClose: () => void;
}

export function TimePlayer({ onClose }: ITimePlayerProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const playClick = useClickSound();
  const isOnline = useAppSelector((s) => s.settings.onlineMode === true);
  const [minute, setMinute] = useState(getMinute);
  const [isWinding, setIsWinding] = useState(false);
  const shiftRef = useRef(0);
  /** Measured once for a move: at every step it would hold the page. */
  const lineRef = useRef({ top: 0, height: 1 });

  useEffect(() => {
    const update = () => setMinute(getMinute());
    const timer = setInterval(update, 1000);
    const unbind = GameEvents.on('timeUpdate', update);
    return () => {
      clearInterval(timer);
      unbind();
    };
  }, []);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[aria-modal="true"]'))
        return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
    };
    // Capture phase, so the panel sees Escape before the screen does.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  const windTo = (wanted: number) => {
    const next = Math.max(0, Math.min(DAY_MINUTES - 1, wanted));
    shiftRef.current = TimeManager.getShiftTo(next);
    TimeManager.setOwnShift(shiftRef.current);
  };

  /** At the end of a move: to save every step of it would hold the page. */
  const save = () => dispatch(updateSettings({ timeShift: shiftRef.current }));

  const handleRelease = () => {
    setIsWinding(false);
    save();
  };

  const windToPointer = (e: PointerEvent<HTMLDivElement>) => {
    const { top, height } = lineRef.current;
    const share = (e.clientY - top) / height;
    windTo(Math.round((share * DAY_MINUTES) / STEP) * STEP);
  };

  const explainOnline = () =>
    dispatch(
      addToast({ type: 'info', message: t('lakeSelect.worldIsShared') }),
    );

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (isOnline) {
      explainOnline();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    lineRef.current = e.currentTarget.getBoundingClientRect();
    setIsWinding(true);
    windToPointer(e);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) windToPointer(e);
  };

  const handleKeyDown = (e: ReactKeyboardEvent) => {
    const step = KEY_STEPS[e.key];
    if (!step || isOnline) return;
    e.preventDefault();
    windTo(minute + step);
    save();
  };

  const time = `${twoDigits(Math.floor(minute / 60))}:${twoDigits(minute % 60)}`;

  return (
    <aside
      className={`${styles.player} ${isOnline ? styles.shared : ''}`}
      data-no-swipe
    >
      <div
        className={`${styles.day} ${isWinding ? styles.winding : ''}`}
        role="slider"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={t('lakeSelect.time')}
        aria-valuemin={0}
        aria-valuemax={DAY_MINUTES - 1}
        aria-valuenow={minute}
        aria-valuetext={time}
        aria-disabled={isOnline}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onLostPointerCapture={handleRelease}
        onKeyDown={handleKeyDown}
      >
        <span className={styles.track} />
        {HOURS.map((hour) => (
          <span
            key={hour}
            className={styles.hour}
            style={{ top: `${(hour / 24) * 100}%` }}
          >
            {hour}
          </span>
        ))}
        <span
          className={styles.hand}
          style={{ transform: `translateY(${(minute / DAY_MINUTES) * 100}%)` }}
        >
          <span className={styles.thumb}>
            <span className={styles.time}>{time}</span>
          </span>
        </span>
      </div>

      <WeatherPicker
        isNight={
          TimeManager.getTimeOfDayAt(Math.floor(minute / 60)) === 'night'
        }
        onRefuse={isOnline ? explainOnline : undefined}
      />

      <label className={styles.online}>
        {t('lakeSelect.online')}
        <input
          type="checkbox"
          role="switch"
          name="online-mode"
          checked={isOnline}
          className={styles.switch}
          onChange={(e) => {
            playClick();
            dispatch(updateSettings({ onlineMode: e.target.checked }));
          }}
        />
      </label>
    </aside>
  );
}
