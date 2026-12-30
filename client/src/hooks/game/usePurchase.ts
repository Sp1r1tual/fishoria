import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type {
  GearItemType,
  GearTypeType,
  IBuyItemPayload,
  IModalConfig,
  IPlayerProfile,
  ShopGearType,
} from '@/common/types';

import { useGameAudio } from '@/hooks/audio/useGameAudio';
import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { useEquipMutation } from '@/queries/inventory.queries';
import { usePlayerQuery } from '@/queries/player.queries';
import { useBuyMutation } from '@/queries/shop.queries';
import { addToast } from '@/store/slices/uiSlice';

import { isLure } from '@/common/utils/bait.util';
import {
  findGoods,
  getEquips,
  resolveEquippedGear,
} from '@/common/utils/gear.util';

/** Smaller purchases are made at once, without a question. */
const CONFIRM_FROM = 100;

const ECHO_SOUNDER = 'echo_sounder';
const REPAIR_KIT = 'repair_kit';

interface IOffer extends IBuyItemPayload {
  name: string;
  quantity: number;
  /** Instead of the usual question. */
  pitch?: Partial<IModalConfig>;
}

/** The new thing, if it suits the rod and is not a spare. */
const findToTake = (
  profile: IPlayerProfile,
  knownUids: Set<string>,
  { itemId, itemType }: IOffer,
) => {
  const { rod, reel, line, hook } = resolveEquippedGear(profile);
  const inUse = { rod, reel, line, hook };
  if (!(itemType in inUse)) return undefined;
  if (inUse[itemType as keyof typeof inUse]?.itemId === itemId)
    return undefined;

  const isSpinning = rod?.rodCategory === 'spinning';
  if (itemType === 'hook' && isLure(itemId) !== isSpinning) return undefined;

  return profile.gearItems.find(
    (item) => item.itemId === itemId && !knownUids.has(item.uid),
  );
};

/** Buying with its questions: `modal` is to be shown by the one who sells. */
export function usePurchase() {
  const dispatch = useAppDispatch();
  const { data: player } = usePlayerQuery();
  const buyMutation = useBuyMutation();
  const equipMutation = useEquipMutation();
  const { onPurchase } = useGameAudio(false);
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();

  const [modal, setModal] = useState<IModalConfig>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const money = player?.money ?? 0;

  const closeModal = () => setModal((shown) => ({ ...shown, isOpen: false }));

  const ask = (question: Omit<IModalConfig, 'isOpen'>) =>
    setModal({
      ...question,
      isOpen: true,
      onConfirm: () => {
        closeModal();
        question.onConfirm();
      },
    });

  const offerToTake = (
    profile: IPlayerProfile,
    uid: string,
    { itemId, itemType, name }: IOffer,
  ) =>
    ask({
      title: t('shop.boughtTitle'),
      message: t('shop.takeNow', { name }),
      icon: findGoods(itemType, itemId)?.icon,
      confirmLabel: t('gear.equip'),
      cancelLabel: t('shop.later'),
      onConfirm: () =>
        equipMutation.mutate({
          equips: getEquips(profile, itemType, itemId, uid),
        }),
    });

  const buy = async (offer: IOffer) => {
    if (buyMutation.isPending) return;
    const { itemId, itemType, quantity, name } = offer;
    const knownUids = new Set(player?.gearItems.map(({ uid }) => uid));
    try {
      const profile = await buyMutation.mutateAsync({
        itemId,
        itemType,
        quantity,
      });
      onPurchase();
      const bought = profile && findToTake(profile, knownUids, offer);
      if (bought) {
        offerToTake(profile, bought.uid, offer);
        return;
      }
      dispatch(
        addToast({
          type: 'success',
          message: t('shop.boughtSuccess', { qty: quantity, name }),
        }),
      );
    } catch (error) {
      // The toast with the reason comes from the request itself.
      console.error('Failed to buy', error);
    }
  };

  const sell = (offer: IOffer) => {
    const { itemId, itemType, quantity, name, pitch } = offer;
    const goods = findGoods(itemType, itemId);
    if (!goods) return;

    const price = goods.price * quantity;
    const isShort = money < price;
    if (price < CONFIRM_FROM && !isShort) {
      void buy(offer);
      return;
    }

    ask({
      title: t('shop.purchaseGear'),
      message:
        quantity > 1
          ? t('shop.confirmMessage', { qty: quantity, name })
          : t('shop.confirmOne', { name }),
      icon: goods.icon,
      price,
      ...pitch,
      refusal: isShort
        ? (pitch?.refusal ?? t('shop.notEnoughMoney'))
        : undefined,
      onConfirm: () => void buy(offer),
    });
  };

  const buyBait = (
    itemType: 'bait' | 'groundbait',
    itemId: string,
    quantity: number,
  ) =>
    sell({
      itemId,
      itemType,
      quantity,
      name: t(`${itemType}s.${itemId}.name`),
      pitch: { title: t('shop.confirmTitle') },
    });

  const buyGear = (type: ShopGearType, { id, price }: GearItemType) => {
    const name = t(`gear_items.${id}.name`);
    const isEchoSounder = id === ECHO_SOUNDER;
    if (isEchoSounder && player?.hasEchoSounder) {
      dispatch(addToast({ type: 'error', message: t('shop.alreadyOwned') }));
      return;
    }

    const itemType: GearTypeType = id === REPAIR_KIT ? REPAIR_KIT : type;
    sell({
      itemId: id,
      itemType,
      quantity: 1,
      name,
      pitch: isEchoSounder
        ? {
            title: name,
            message: t('shop.echoSounder.message'),
            points: t('shop.echoSounder.points', {
              returnObjects: true,
            }) as string[],
            cancelLabel: t('shop.later'),
            refusal: t('shop.echoSounder.saveUp', {
              value: formatNumber(price - money),
            }),
          }
        : undefined,
    });
  };

  return { modal, closeModal, buyBait, buyGear };
}
