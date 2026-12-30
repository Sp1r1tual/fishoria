import { useTranslation } from 'react-i18next';

import type { IFishCatch, ITrashCatch, CatchResultType } from '@/common/types';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { Medal } from '@/components/UI/Medal/Medal';
import { SkeletonImage } from '@/components/UI/skeletons/SkeletonImage/SkeletonImage';
import { UniversalModal } from '@/components/UI/modals/UniversalModal/UniversalModal';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { useCatchFishMutation } from '@/queries/game.queries';
import { resetGame } from '@/store/slices/gameSlice';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import { getBaitName, isLure } from '@/common/utils/bait.util';
import {
  formatWeight,
  getFishPrice,
  getMedal,
} from '@/common/utils/fish.utils';

import coinIcon from '@/assets/ui/coin.webp';
import trashIcon from '@/assets/ui/trash_icon.webp';

import styles from './CatchPopup.module.css';

interface ICatchPopupProps {
  result: CatchResultType;
  sceneRef: React.RefObject<LakeScene | null>;
}

export function CatchPopup({ result, sceneRef }: ICatchPopupProps) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const playClick = useClickSound();
  const catchMutation = useCatchFishMutation();

  const finish = (isReleased: boolean) => {
    playClick();

    dispatch(resetGame());
    sceneRef.current?.resetCast();

    if (result.type === 'fish') {
      const { species, ...fish } = result as IFishCatch;

      catchMutation.mutate({
        speciesId: species.id,
        speciesName: species.name,
        weight: fish.weight,
        length: fish.length,
        lakeId: fish.lakeId,
        lakeName: fish.lakeName,
        baitUsed: fish.baitUsed,
        method: fish.method,
        maxWeight: species.weightRange.max,
        isReleased,
        rodDamage: fish.rodDamage || 0,
        reelDamage: fish.reelDamage || 0,
        tackleStrengthExceeded: fish.tackleStrengthExceeded || false,
      });
    } else if (result.type === 'trash') {
      const trash = result as ITrashCatch;

      catchMutation.mutate({
        speciesId: trash.name,
        speciesName: trash.name,
        weight: trash.weight,
        length: trash.length,
        lakeId: trash.lakeId,
        lakeName: trash.lakeName,
        baitUsed: trash.baitUsed,
        method: trash.method,
        isReleased: true,
        // /game/catch already applies this wear; do not send it again.
        rodDamage: trash.rodDamage || 0,
        reelDamage: trash.reelDamage || 0,
      });
    }
  };

  const isPending = catchMutation.isPending;

  if (result.type === 'trash') {
    return (
      <UniversalModal
        isOpen={true}
        type="default"
        title={t(`trash.${result.name}.name`)}
        header={
          <div className={`panel-stage ${styles.stage}`}>
            <img src={trashIcon} alt="" className={styles.trashImage} />
          </div>
        }
        actions={
          <WoodyButton
            id="catch-discard"
            variant="green"
            onClick={() => finish(true)}
            label={t('catch.discard')}
            disabled={isPending}
          />
        }
      >
        <p className={styles.trashDesc}>
          {t(`trash.${result.name}.description`)}
        </p>
      </UniversalModal>
    );
  }

  const fish = result as IFishCatch;

  const medal = getMedal(fish.species.id, fish.weight);

  return (
    <UniversalModal
      isOpen={true}
      type={medal === 'gold' ? 'success' : 'info'}
      title={t(`fish.${fish.species.id}.name`)}
      description={
        <div className={styles.result}>
          <strong className={styles.weight}>
            {formatWeight(fish.weight)} <small>{t('units.kg')}</small>
          </strong>
          {medal && (
            <span className={`${styles.award} ${styles[medal]}`}>
              {t(`medals.${medal}`)}
            </span>
          )}
        </div>
      }
      header={
        <div
          className={`panel-stage ${styles.stage} ${medal ? styles[`stage_${medal}`] : ''}`}
        >
          <SkeletonImage
            src={fish.species.imageUrl}
            alt=""
            className={styles.fishImage}
            wrapperClassName={styles.fishPicture}
            objectFit="contain"
            skeletonHeight={100}
          />
          {medal && <Medal medal={medal} className={styles.medal} />}
        </div>
      }
      actions={
        <>
          <WoodyButton
            id="catch-keep"
            onClick={() => finish(false)}
            label={t('catch.keep')}
            variant="green"
            disabled={isPending}
          />

          <WoodyButton
            id="catch-release"
            onClick={() => finish(true)}
            label={t('catch.release')}
            variant="brown"
            disabled={isPending}
          />
        </>
      }
    >
      <div className={styles.fishBody}>
        <p className={styles.fishDesc}>
          {t(`fish.${fish.species.id}.description`)}
        </p>

        <div className={styles.meta}>
          <div className={styles.metaRow}>
            <span>{t('inventory.table.value')}</span>
            <span className={styles.price}>
              <img src={coinIcon} alt="" />
              {formatNumber(
                getFishPrice({
                  speciesId: fish.species.id,
                  weight: fish.weight,
                }),
              )}
            </span>
          </div>
          <div className={styles.metaRow}>
            <span>{t(isLure(fish.baitUsed) ? 'hud.lure' : 'hud.bait')}</span>
            <span>{getBaitName(t, fish.baitUsed)}</span>
          </div>
          <div className={styles.metaRow}>
            <span>{t('catch.caughtAt')}</span>
            <span>{t(`lakes.${fish.lakeId}.name`)}</span>
          </div>
        </div>
      </div>
    </UniversalModal>
  );
}
