import { useTranslation } from 'react-i18next';

import type { ILossEvent } from '@/common/types';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';

import { InfoPopup } from '@/components/UI/InfoPopup/InfoPopup';

import { clearLossEvent } from '@/store/slices/gameSlice';

import tensionIcon from '@/assets/ui/tension_event.webp';
import biteIcon from '@/assets/ui/bite_event.webp';
import escapeIcon from '@/assets/ui/escape_event.webp';
import snagIcon from '@/assets/ui/snag_event.webp';

import styles from './LossSync.module.css';

const LOSS_ICONS: Record<ILossEvent['reason'], string> = {
  tension: tensionIcon,
  bite: biteIcon,
  escape: escapeIcon,
  strain: escapeIcon,
  heavy: escapeIcon,
  late: escapeIcon,
  weak: escapeIcon,
  hook: escapeIcon,
  snag: snagIcon,
};

export function LossSync() {
  const dispatch = useAppDispatch();
  const { t, i18n } = useTranslation();
  const lossEvent = useAppSelector((s) => s.game.lossEvent);

  if (!lossEvent) return null;

  const { reason, itemNames, lostMeters, overload } = lossEvent;

  const lost = itemNames.map((name) => t('loss.item', { name }));
  if (lostMeters) {
    lost.push(t('loss.line', { meters: Math.round(lostMeters) }));
  }
  const items = new Intl.ListFormat(i18n.language).format(lost);

  return (
    <InfoPopup
      isOpen
      type="danger"
      title={t(`loss.${reason}.title`)}
      confirmLabel={t('nav.ok')}
      icon={<img src={LOSS_ICONS[reason]} alt="" className={styles.icon} />}
      message={
        <>
          <p>{t(`loss.${reason}.msg`, { ...overload })}</p>
          <p className={styles.lost}>{t('loss.lost', { items })}</p>
        </>
      }
      onConfirm={() => dispatch(clearLossEvent())}
    />
  );
}
