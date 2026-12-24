import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useFishText } from '@/hooks/ui/useFishText';

import styles from './BottomInfo.module.css';

/** "About the game": a text with a fish that follows the pointer. */
export const BottomInfo = () => {
  const { t, i18n } = useTranslation();
  const areaRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useFishText({ areaRef, textRef, canvasRef }, i18n.language);

  const sections = t('bottomInfo.sections', { returnObjects: true }) as {
    title?: string;
    text: string;
  }[];

  return (
    <div ref={areaRef} className={styles.area}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <div ref={textRef} className={styles.text}>
        {sections.map(({ title, text }) => (
          <div key={text} className={title ? styles.part : styles.intro}>
            {title && <h3 className={styles.title}>{title}</h3>}
            <p>{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
