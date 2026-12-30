import { useState } from 'react';

import type { GearItemType } from '@/common/types';

import { usePlayerQuery } from '@/queries/player.queries';
import { usePurchase } from './usePurchase';

import { countBaits } from '@/common/utils/bait.util';
import { resolveEquippedGear } from '@/common/utils/gear.util';

const USUAL_QTY = 5;
const ECHO_SOUNDER = 'echo_sounder';

/** The shop as this player sees it: what is owned already, what suits. */
export function useShop() {
  const { data: player } = usePlayerQuery();
  const purchase = usePurchase();
  const [qtys, setQtys] = useState<Record<string, number>>({});

  const gearItems = player?.gearItems ?? [];
  const { baitCounts, groundbaitCounts } = countBaits(player?.consumables);
  const equipped = player && resolveEquippedGear(player);

  const countOwned = (id: string) =>
    id === ECHO_SOUNDER
      ? Number(!!player?.hasEchoSounder)
      : gearItems.filter(({ itemId }) => itemId === id).length;

  /** The server gives the echo sounder and the free things only once. */
  const isOwnedOnce = ({ id, price }: GearItemType) =>
    id === ECHO_SOUNDER
      ? !!player?.hasEchoSounder
      : price === 0 &&
        gearItems.some(({ itemId, isBroken }) => itemId === id && !isBroken);

  return {
    ...purchase,
    money: player?.money ?? 0,
    baitCounts,
    groundbaitCounts,
    countOwned,
    isOwnedOnce,
    favoriteRigs: {
      rod: equipped?.rod?.rodCategory ?? 'float',
      hook: equipped?.hook?.rigType ?? 'float',
    },
    getQty: (id: string) => qtys[id] ?? USUAL_QTY,
    setQty: (id: string, qty: number) =>
      setQtys((known) => ({ ...known, [id]: qty })),
  };
}
