import Skeleton from 'react-loading-skeleton';

import { ProfileTrophies } from './ProfileTrophies';

import hero from './ProfileHero.module.css';
import styles from './ProfileModal.module.css';

/** As high as the profile of another player: the window does not jump. */
export const ProfileSkeleton = () => (
  <div className={styles.view}>
    <div className={hero.hero}>
      <Skeleton circle className={hero.picture} />
      <div className={hero.info}>
        <p className={hero.name}>
          <Skeleton width={150} />
        </p>
        <Skeleton containerClassName={hero.role} width={52} />
        <p className={styles.since}>
          <Skeleton width={80} />
        </p>
        <p className={styles.since}>
          <Skeleton width={170} />
        </p>
      </div>
    </div>
    <ProfileTrophies />
  </div>
);
