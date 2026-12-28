import { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type {
  IBuyItemPayload,
  IGadgetConfig,
  GearItemType,
  GearTypeType,
  IModalConfig,
  IOwnedGearItem,
  IPlayerProfile,
} from '@/common/types';

import { useGameAudio } from '@/hooks/audio/useGameAudio';

import {
  BAITS,
  BAIT_IDS,
  GROUNDBAITS,
  GROUNDBAIT_IDS,
} from '@/common/configs/game';

import { countBaits, isLure } from '@/common/utils/bait.util';
import { getEquips, resolveEquippedGear } from '@/common/utils/gear.util';
import { addToast } from '@/store/slices/uiSlice';
import { useAppDispatch } from '@/hooks/core/useAppStore';
import { usePlayerQuery } from '@/queries/player.queries';
import { useEquipMutation } from '@/queries/inventory.queries';
import { useBuyMutation } from '@/queries/shop.queries';

/** Smaller purchases are made at once, without a question. */
const CONFIRM_FROM = 100;

const UNIQUE_GADGET_IDS = ['echo_sounder'] as const;
const isUniqueGadget = (id: string) =>
  UNIQUE_GADGET_IDS.includes(id as (typeof UNIQUE_GADGET_IDS)[number]);

interface IOffer extends IBuyItemPayload {
  title: string;
  name: string;
  icon?: string;
  price: number;
  quantity: number;
}

export function useShop() {
  const dispatch = useAppDispatch();
  const { data: player, isLoading } = usePlayerQuery();
  const buyMutation = useBuyMutation();
  const equipMutation = useEquipMutation();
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

  const notifySuccess = (message: string) =>
    dispatch(addToast({ message, type: 'success' }));

  const notifyError = (message: string) =>
    dispatch(addToast({ message, type: 'error' }));

  const closeModal = () => setModal((p) => ({ ...p, isOpen: false }));

  const setQty = (id: string, qty: number) =>
    setQtys((p) => ({ ...p, [id]: qty }));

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

  const favoriteRigs = useMemo(() => {
    const { rod, hook } = player
      ? resolveEquippedGear(player)
      : { rod: null, hook: null };
    return { rod: rod?.rodCategory ?? 'float', hook: hook?.rigType ?? 'float' };
  }, [player]);

  /** The server gives the echo sounder and the free things only once. */
  const isOwnedOnce = ({ id, price }: GearItemType | IGadgetConfig) =>
    isUniqueGadget(id)
      ? !!player?.hasEchoSounder
      : price === 0 &&
        !!player?.gearItems.some((g) => g.itemId === id && !g.isBroken);

  /** Offers to take the new thing, if it suits the rod and is not a spare. */
  const offerToTake = (
    profile: IPlayerProfile,
    knownUids: Set<string>,
    { itemId, itemType, name, icon }: IOffer,
  ) => {
    const { rod, reel, line, hook } = resolveEquippedGear(profile);
    const inUse = { rod, reel, line, hook }[itemType as 'rod'];
    const isTackle = ['rod', 'reel', 'line', 'hook'].includes(itemType);
    const isSuitable =
      itemType !== 'hook' ||
      isLure(itemId) === (rod?.rodCategory === 'spinning');
    const bought = profile.gearItems.find(
      (g) => g.itemId === itemId && !knownUids.has(g.uid),
    );
    if (!isTackle || !isSuitable || !bought || inUse?.itemId === itemId) {
      return false;
    }

    setModal({
      isOpen: true,
      title: t('shop.boughtTitle'),
      message: t('shop.takeNow', { name }),
      icon,
      confirmLabel: t('gear.equip'),
      cancelLabel: t('shop.later'),
      onConfirm: () => {
        closeModal();
        equipMutation.mutate({
          equips: getEquips(
            profile,
            itemType as GearTypeType,
            itemId,
            bought.uid,
          ),
        });
      },
    });
    return true;
  };

  const buy = async (item: IOffer) => {
    if (buyMutation.isPending) return;
    const { itemId, itemType, quantity, name } = item;
    const knownUids = new Set(player?.gearItems.map(({ uid }) => uid));
    try {
      const profile = await buyMutation.mutateAsync({
        itemId,
        itemType,
        quantity,
      });
      onPurchase();
      if (profile && offerToTake(profile, knownUids, item)) return;
      notifySuccess(t('shop.boughtSuccess', { qty: quantity, name }));
    } catch (error) {
      // The toast with the reason comes from the request itself.
      console.error('Failed to buy', error);
    }
  };

  const offer = (item: IOffer) => {
    const { title, name, icon, price, quantity } = item;
    const total = price * quantity;
    if (total < CONFIRM_FROM && money >= total) {
      void buy(item);
      return;
    }

    setModal({
      isOpen: true,
      title,
      message:
        quantity > 1
          ? t('shop.confirmMessage', { qty: quantity, name })
          : t('shop.confirmOne', { name }),
      icon,
      price: total,
      refusal: money < total ? t('shop.notEnoughMoney') : undefined,
      onConfirm: () => {
        closeModal();
        void buy(item);
      },
    });
  };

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
    isOwnedOnce,
    favoriteRigs,
  };
}
