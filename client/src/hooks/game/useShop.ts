import { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type {
  IBuyItemPayload,
  IGadgetConfig,
  GearItemType,
  GearTypeType,
  IModalConfig,
  IOwnedGearItem,
} from '@/common/types';

import { useGameAudio } from '@/hooks/audio/useGameAudio';

import {
  BAITS,
  BAIT_IDS,
  GROUNDBAITS,
  GROUNDBAIT_IDS,
} from '@/common/configs/game';

import { countBaits } from '@/common/utils/bait.util';
import { addToast } from '@/store/slices/uiSlice';
import { useAppDispatch } from '@/hooks/core/useAppStore';
import { usePlayerQuery } from '@/queries/player.queries';
import { useBuyMutation } from '@/queries/shop.queries';

const UNIQUE_GADGET_IDS = ['echo_sounder'] as const;
const isUniqueGadget = (id: string) =>
  UNIQUE_GADGET_IDS.includes(id as (typeof UNIQUE_GADGET_IDS)[number]);

interface IOffer extends IBuyItemPayload {
  title: string;
  name: string;
  icon?: string;
  /** Of one piece. */
  price: number;
  quantity: number;
}

export function useShop() {
  const dispatch = useAppDispatch();
  const { data: player, isLoading } = usePlayerQuery();
  const buyMutation = useBuyMutation();
  const { onPurchase } = useGameAudio(false);
  const { t } = useTranslation();

  const money = player?.money ?? 0;

  const { baitCounts, groundbaitCounts } = useMemo(
    () => countBaits(player?.consumables),
    [player?.consumables],
  );

  const gearCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const items = player?.gearItems ?? [];
    for (const g of items) {
      const key = `${g.itemType}_${g.itemId}`;
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [player?.gearItems]);

  const [qtys, setQtys] = useState<Record<string, number>>({
    ...Object.fromEntries(BAIT_IDS.map((id) => [id, 5])),
    ...Object.fromEntries(GROUNDBAIT_IDS.map((id) => [id, 5])),
  });

  const [modal, setModal] = useState<IModalConfig>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // ─── Notifications ────────────────────────────────────────────────────────

  const notifySuccess = (message: string) =>
    dispatch(addToast({ message, type: 'success' }));

  const notifyError = (message: string) =>
    dispatch(addToast({ message, type: 'error' }));

  // ─── Modal ────────────────────────────────────────────────────────────────

  const closeModal = () => setModal((p) => ({ ...p, isOpen: false }));

  // ─── Qty ──────────────────────────────────────────────────────────────────

  const setQty = (id: string, qty: number) =>
    setQtys((p) => ({ ...p, [id]: qty }));

  // ─── Owned count ──────────────────────────────────────────────────────────

  const getOwnedCount = useCallback(
    (type: GearTypeType, id: string): number => {
      if (!player) return 0;
      if (type === 'bait') return baitCounts[id] ?? 0;
      if (type === 'groundbait') return groundbaitCounts[id] ?? 0;

      if (type === 'gadget') {
        if (id === 'echo_sounder') return player.hasEchoSounder ? 1 : 0;
        if (id === 'repair_kit') {
          return player.gearItems.filter(
            (g: IOwnedGearItem) => g.itemId === 'repair_kit',
          ).length;
        }
        return 0;
      }
      return gearCounts[`${type}_${id}`] ?? 0;
    },
    [player, baitCounts, groundbaitCounts, gearCounts],
  );

  // ─── Buying ───────────────────────────────────────────────────────────────

  /** Asks the player first. The answer of the server comes as a toast. */
  const offer = ({ title, name, icon, price, ...payload }: IOffer) => {
    const { quantity } = payload;
    const total = price * quantity;

    if (money < total) {
      notifyError(t('shop.notEnoughMoney'));
      return;
    }

    setModal({
      isOpen: true,
      title,
      message: t('shop.confirmMessage', { qty: quantity, name }),
      icon,
      price: total,
      onConfirm: async () => {
        closeModal();
        try {
          await buyMutation.mutateAsync(payload);
          notifySuccess(t('shop.boughtSuccess', { qty: quantity, name }));
          onPurchase();
        } catch (error) {
          // The toast with the reason comes from the request itself.
          console.error('Failed to buy', error);
        }
      },
    });
  };

  /** What is sold by the piece: as many as the player has chosen. */
  const offerBaits = (
    itemType: 'bait' | 'groundbait',
    id: string,
    { icon, price }: { icon?: string; price: number },
  ) =>
    offer({
      title: t('shop.confirmTitle'),
      name: t(`${itemType}s.${id}.name`),
      icon,
      price,
      itemId: id,
      itemType,
      quantity: qtys[id] ?? 1,
    });

  const handleBuyBait = (id: string) => offerBaits('bait', id, BAITS[id]);

  const handleBuyGroundbait = (id: string) =>
    offerBaits('groundbait', id, GROUNDBAITS[id as keyof typeof GROUNDBAITS]);

  const handleBuyGear = (
    itemType: IBuyItemPayload['itemType'],
    { id, icon, price }: GearItemType | IGadgetConfig,
  ) =>
    offer({
      title: t('shop.purchaseGear'),
      name: t(`gear_items.${id}.name`),
      icon,
      price,
      itemId: id,
      itemType,
      quantity: 1,
    });

  const handleBuyGadget = (item: IGadgetConfig) => {
    if (isUniqueGadget(item.id) && getOwnedCount('gadget', item.id) > 0) {
      notifyError(t('shop.alreadyOwned'));
      return;
    }
    handleBuyGear(item.id === 'repair_kit' ? 'repair_kit' : 'gadget', item);
  };

  return {
    player,
    isLoading,
    money,
    baitCounts,
    groundbaitCounts,
    qtys,
    modal,
    closeModal,
    setQty,
    getOwnedCount,
    handleBuyBait,
    handleBuyGroundbait,
    handleBuyGear,
    handleBuyGadget,
    isUniqueGadget,
  };
}
