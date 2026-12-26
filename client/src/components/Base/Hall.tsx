import { useTranslation } from 'react-i18next';

import { CabinWall } from '../UI/Cabin/Cabin';
import { Lamp, Place, PlaceSign } from './Place';

import doorImg from '@/assets/base/door.webp';
import stairsImg from '@/assets/base/stairs.webp';
import tableImg from '@/assets/base/table.webp';
import tableLeftLitImg from '@/assets/base/table_left_lit.webp';

import styles from './Hall.module.css';

export function Hall() {
  const { t } = useTranslation();

  return (
    <CabinWall label={t('base.rooms.hall')} className={styles.wall}>
      <div className={styles.doorway}>
        <PlaceSign id="lake" className={styles['lake-sign']} />
        <Place id="lake" className={styles.door}>
          <img src={doorImg} alt="" />
        </Place>
      </div>

      <div className={styles.storey} aria-hidden="true" />
      <img src={stairsImg} alt="" className={styles.stairs} />

      <PlaceSign id="bags" className={styles['bags-sign']} />
      <div className={styles.corner}>
        <Place id="bags" className={styles.table}>
          {/* The lamp hangs on the other side of the table on phones. */}
          <picture>
            <source media="(max-width: 599px)" srcSet={tableLeftLitImg} />
            <img src={tableImg} alt="" />
          </picture>
        </Place>
        <Lamp className={styles.lamp} />
      </div>
    </CabinWall>
  );
}
