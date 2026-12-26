import { useTranslation } from 'react-i18next';

import { LAKES } from '@/common/configs/game';

import { CabinWall } from '../UI/Cabin/Cabin';
import { LakeWindow } from '../UI/LakeWindow/LakeWindow';
import { Lamp, Place, PlaceSign } from './Place';

import barrelImg from '@/assets/base/barrel.webp';
import benchImg from '@/assets/base/bench.webp';
import threadImg from '@/assets/gear/line_thread.webp';
import reelImg from '@/assets/gear/reel_handmade.webp';
import classicRodImg from '@/assets/gear/rod_spinning_classic.webp';
import proRodImg from '@/assets/gear/rod_pro.webp';
import bambooRodImg from '@/assets/gear/rod_starter.webp';

import styles from './Workshop.module.css';

/** Seen in the window until the player's own lake has a view of its own. */
const VIEW_LAKE = LAKES[0];

export function Workshop() {
  const { t } = useTranslation();

  return (
    <CabinWall label={t('base.rooms.workshop')} className={styles.wall}>
      <div className={styles.rods} aria-hidden="true">
        <img src={bambooRodImg} alt="" />
        <img src={proRodImg} alt="" />
        <img src={classicRodImg} alt="" />
        <img src={barrelImg} alt="" className={styles.barrel} />
      </div>

      <div className={styles.corner}>
        <PlaceSign id="workbench" className={styles.sign} />
        <div className={styles.window}>
          <LakeWindow lake={VIEW_LAKE} />
        </div>
        <Place id="workbench" className={styles.bench}>
          <img src={benchImg} alt="" />
          <img src={reelImg} alt="" className={styles.reel} />
          <img src={threadImg} alt="" className={styles.thread} />
        </Place>
        <Lamp className={styles.lamp} />
      </div>
    </CabinWall>
  );
}
