import { useEffect, useState } from 'react';

import perch from '@/assets/fish/perch.webp';
import body from '@/assets/rudko/body.webp';
import brim from '@/assets/rudko/brim.webp';
import ear from '@/assets/rudko/ear.webp';
import eye from '@/assets/rudko/eye.webp';
import frown from '@/assets/rudko/frown.webp';
import hat from '@/assets/rudko/hat.webp';
import head from '@/assets/rudko/head.webp';
import lid from '@/assets/rudko/lid.webp';
import lip from '@/assets/rudko/lip.webp';
import muzzle from '@/assets/rudko/muzzle.webp';
import paw from '@/assets/rudko/paw.webp';
import shine from '@/assets/rudko/shine.webp';
import smile from '@/assets/rudko/smile.webp';
import tail from '@/assets/rudko/tail.webp';
import whiskers from '@/assets/rudko/whiskers.webp';

import styles from './RudkoPortrait.module.css';

export type RudkoMoodType = 'calm' | 'alert' | 'sad' | 'happy';

const PICTURES = [
  perch,
  body,
  brim,
  ear,
  eye,
  frown,
  hat,
  head,
  lid,
  lip,
  muzzle,
  paw,
  shine,
  smile,
  tail,
  whiskers,
];

/** The size of the whole drawing; the places below are in its units. */
const WIDTH = 210;
const HEIGHT = 212;

type BoxType = readonly [x: number, y: number, width: number, height: number];

const place = ([x, y, width, height]: BoxType): React.CSSProperties => ({
  left: `${(x / WIDTH) * 100}%`,
  top: `${(y / HEIGHT) * 100}%`,
  width: `${(width / WIDTH) * 100}%`,
  height: `${(height / HEIGHT) * 100}%`,
});

interface IPartProps {
  src: string;
  box: BoxType;
  className?: string;
}

const Part = ({ src, box, className }: IPartProps) => (
  <img
    src={src}
    alt=""
    draggable={false}
    className={className}
    style={place(box)}
  />
);

/** It lies behind the head, which has holes for the eyes. */
const Eye = () => (
  <>
    <Part src={eye} box={[64.5, 93, 29, 29]} />
    <span className={styles.pupil} style={place([71.5, 98.5, 14, 17])} />
  </>
);

const EYE_SHINES: BoxType[] = [
  [69.5, 97, 19, 20],
  [112.5, 97, 19, 20],
];

/** The pictures come together: a cat in pieces would frighten. */
const useAllLoaded = (urls: string[]): boolean => {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isActive = true;
    const load = (url: string) =>
      new Promise<void>((resolve) => {
        const picture = new Image();
        picture.onload = picture.onerror = () => resolve();
        picture.src = url;
      });
    void Promise.all(urls.map(load)).then(() => {
      if (isActive) setIsLoaded(true);
    });
    return () => {
      isActive = false;
    };
  }, [urls]);

  return isLoaded;
};

/** Rudko the cat, painted in layers, so that each of them can live. */
export const RudkoPortrait = ({ mood }: { mood: RudkoMoodType }) => {
  const isLoaded = useAllLoaded(PICTURES);

  return (
    <div
      className={`${styles.cat} ${styles[mood]} ${isLoaded ? '' : styles.hidden}`}
      aria-hidden="true"
    >
      <div className={styles.tail}>
        <Part src={tail} box={[137, 106, 77, 107]} />
      </div>
      <div className={styles.body}>
        <Part src={body} box={[17, 139, 166, 74]} />
      </div>

      {/* The nearer a part is, the farther it goes when the head turns. */}
      <div className={styles.head}>
        <div className={styles.eyes}>
          <Eye />
          <div className={styles.mirror}>
            <Eye />
          </div>
          {/* The light falls on both eyes from the same side. */}
          {EYE_SHINES.map((box) => (
            <Part key={box[0]} src={shine} box={box} />
          ))}
        </div>
        <div className={styles.eyelid}>
          <Part src={lid} box={[58.5, 64, 41, 39]} />
          <Part src={lid} box={[101.5, 64, 41, 39]} />
        </div>
        <Part src={head} box={[28, 48, 143, 120]} />

        <div className={styles.face}>
          <Part src={muzzle} box={[72, 111, 56, 31]} className={styles.smile} />
          <Part src={smile} box={[81, 131, 38, 8]} className={styles.smile} />
          <Part src={muzzle} box={[72, 111, 56, 31]} className={styles.frown} />
          <Part src={frown} box={[84, 131, 32, 10]} className={styles.frown} />
          <Part src={perch} box={[55, 119, 90, 43]} className={styles.fish} />
          <Part src={lip} box={[75, 112, 50, 26]} className={styles.fish} />
          <Part src={whiskers} box={[26, 112, 148, 36]} />
        </div>

        <div className={styles.hat}>
          <Part src={hat} box={[18, 23, 164, 67]} />
          <div className={styles.earLeft}>
            <Part src={ear} box={[31, 30, 43, 54]} />
          </div>
          <div className={styles.mirror}>
            <div className={styles.earRight}>
              <Part src={ear} box={[31, 30, 43, 54]} />
            </div>
          </div>
          {/* The front edge of the slits, before the ears. */}
          <Part src={brim} box={[34, 69, 132, 18]} />
        </div>
      </div>

      <div className={styles.pawLeft}>
        <Part src={paw} box={[108, 185, 40, 28]} />
      </div>
      <div className={styles.paw}>
        <Part src={paw} box={[108, 185, 40, 28]} />
      </div>
    </div>
  );
};
