import { useTranslation } from 'react-i18next';

import { CabinWall } from '../UI/Cabin/Cabin';
import { Firelight, Place, PlaceSign, PlaceText } from './Place';

import logsImg from '@/assets/base/logs.webp';
import stoveImg from '@/assets/base/stove.webp';
import breamImg from '@/assets/fish/bream.webp';
import perchImg from '@/assets/fish/perch.webp';
import roachImg from '@/assets/fish/roach.webp';
import boardImg from '@/assets/trophies/board.webp';

import styles from './Kitchen.module.css';

export function Kitchen() {
  const { t } = useTranslation();

  return (
    <CabinWall label={t('base.rooms.kitchen')} className={styles.wall}>
      <div className={styles.orders}>
        <Place id="orders" className={styles.board}>
          <img src={boardImg} alt="" />
        </Place>
        <div className={styles.paper}>
          <PlaceText id="orders" />
        </div>
      </div>

      <div className={styles.line} aria-hidden="true">
        <img src={roachImg} alt="" />
        <img src={perchImg} alt="" />
        <img src={breamImg} alt="" />
        <img src={roachImg} alt="" />
      </div>

      <div className={styles.hearth}>
        <span className={styles.pipe} aria-hidden="true" />
        <PlaceSign id="smokehouse" className={styles.sign} />
        <Place id="smokehouse" className={styles.stove}>
          <img src={stoveImg} alt="" />
          <span className={styles.fish}>
            <img src={roachImg} alt="" />
            <img src={breamImg} alt="" />
            <img src={perchImg} alt="" />
          </span>
        </Place>
        <Firelight className={styles.fire} />
      </div>

      <img src={logsImg} alt="" className={styles.logs} />
    </CabinWall>
  );
}
