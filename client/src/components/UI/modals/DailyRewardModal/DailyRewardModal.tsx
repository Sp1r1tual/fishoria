import { useTranslation } from 'react-i18next';

import type { IDailyReward } from '@/common/types';

import { UniversalModal } from '../UniversalModal/UniversalModal';
import { WoodyButton } from '../../buttons/WoodyButton/WoodyButton';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { usePlayerQuery, useClaimDailyReward } from '@/queries/player.queries';

import { BAITS } from '@/common/configs/game/bait.config';
import { GROUNDBAITS } from '@/common/configs/game/groundbait.config';
import { SHOP_HOOKS } from '@/common/configs/game/gear.config';
import { DAILY_REWARDS } from '@/common/configs/game/daily-rewards.config';

import coinIcon from '@/assets/ui/coin.webp';

import styles from './DailyRewardModal.module.css';

/** More of them would not fit on one card. */
const MAX_ICONS = 3;

/** What a day gives: pictures of it and how much there is. */
function getPreview(
  { money, consumables = [], gearItems = [] }: IDailyReward,
  formatNumber: (value: number) => string,
) {
  if (money) return { icons: [coinIcon], amount: `+${formatNumber(money)}` };

  const icons = [
    ...consumables.map(({ itemType, itemId }) =>
      itemType === 'groundbait'
        ? GROUNDBAITS[itemId]?.icon
        : BAITS[itemId]?.icon,
    ),
    ...gearItems.map(
      ({ itemId }) => SHOP_HOOKS.find((hook) => hook.id === itemId)?.icon,
    ),
  ];
  const count =
    consumables.reduce((sum, { quantity }) => sum + quantity, 0) +
    gearItems.length;

  return {
    icons: icons.filter((icon) => !!icon).slice(0, MAX_ICONS),
    amount: `×${count}`,
  };
}

export function DailyRewardModal() {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const { data: player } = usePlayerQuery();
  const claimDailyReward = useClaimDailyReward();

  const reward = player?.dailyReward;
  if (!reward) return null;

  const getDayClass = (day: number) => {
    if (day < reward.day) return styles.claimed;
    return day === reward.day ? styles.today : '';
  };

  return (
    <UniversalModal
      isOpen
      title={t('dailyReward.title')}
      type="success"
      actions={
        <WoodyButton
          id="claim-daily"
          variant="green"
          onClick={claimDailyReward}
          label={t('dailyReward.claim')}
        />
      }
    >
      <ol className={styles.week}>
        {DAILY_REWARDS.map((config) => {
          const { day } = config;
          const { icons, amount } = getPreview(config, formatNumber);

          return (
            <li
              key={day}
              aria-current={day === reward.day ? 'date' : undefined}
              className={`${styles.day} ${getDayClass(day)}`}
            >
              <span className={styles.name}>
                {t('dailyReward.day', { day })}
              </span>
              <span className={styles.icons}>
                {icons.map((icon) => (
                  <img key={icon} src={icon} alt="" className={styles.icon} />
                ))}
              </span>
              <span className={styles.amount}>{amount}</span>
              {day < reward.day && <span className={styles.check}>✓</span>}
            </li>
          );
        })}
      </ol>
    </UniversalModal>
  );
}
