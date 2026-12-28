import alert from '@/assets/rudi/alert.webp';
import calm from '@/assets/rudi/calm.webp';
import happy from '@/assets/rudi/happy.webp';
import sad from '@/assets/rudi/sad.webp';

import styles from './RudiPortrait.module.css';

/** Shots of the 3D model, made by `scripts/rudi/blender/frames.py`. */
const PICTURES = { calm, alert, sad, happy };

export type RudiMoodType = keyof typeof PICTURES;

const MOODS = Object.keys(PICTURES) as RudiMoodType[];

/** All the moods lie on the page at once, or a new one would blink. */
export const RudiPortrait = ({ mood }: { mood: RudiMoodType }) => (
  <div className={styles.cat} aria-hidden="true">
    {MOODS.map((name) => (
      <img
        key={name}
        src={PICTURES[name]}
        alt=""
        draggable={false}
        decoding="sync"
        className={name === mood ? styles.shown : undefined}
      />
    ))}
  </div>
);
