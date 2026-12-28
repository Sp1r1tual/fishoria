import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { RudiPortrait, type RudiMoodType } from './RudiPortrait';
import type { SideType } from './rudi-place';

import styles from './RudiFigure.module.css';

interface IRudiFigureProps {
  ref?: Ref<HTMLDivElement>;
  /** A key of `rudi` in the locales. */
  line: string;
  mood: RudiMoodType;
  side: SideType;
  className: string;
  /** His words stay beside him on a phone too. */
  isBeside?: boolean;
  answer?: string;
  onAnswer?: () => void;
}

export function RudiFigure({
  ref,
  line,
  mood,
  side,
  className,
  isBeside = false,
  answer,
  onAnswer,
}: IRudiFigureProps) {
  const { t } = useTranslation();

  const figureClass = [
    styles.figure,
    side === 'left' ? styles.left : '',
    isBeside ? styles.beside : styles.stacked,
    className,
  ].join(' ');

  return (
    <div ref={ref} className={figureClass}>
      <div key={line} className={styles.bubble}>
        <p role="status">{t(`rudi.${line}`)}</p>
        {answer && (
          <WoodyButton
            variant="green"
            size="sm"
            className={styles.answer}
            label={t(`rudi.${answer}`)}
            onClick={onAnswer}
          />
        )}
      </div>
      <div className={styles.cat}>
        <RudiPortrait mood={mood} />
      </div>
    </div>
  );
}
