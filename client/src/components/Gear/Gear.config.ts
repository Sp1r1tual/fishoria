import type { TFunction } from 'i18next';

import type {
  GearTypeType,
  IGearItemBase,
  IPlayerProfile,
} from '@/common/types';

import type { sortOwnedGear } from '@/common/utils/gear-lists.util';

import type { IGearCategoryProps } from './GearCategory';

export const CATEGORY_IDS = [
  'rods',
  'reels',
  'lines',
  'hooks',
  'bait',
  'groundbait',
  'gadgets',
] as const;
type CategoryIdType = (typeof CATEGORY_IDS)[number];

interface IGearHandlers {
  onEquip: (type: GearTypeType, item: IGearItemBase, uid?: string) => void;
  onDelete: (item: IGearItemBase) => void;
  onRepair: (
    kitUid: string,
    targetUid: string,
    targetType: 'rod' | 'reel',
  ) => Promise<void>;
  onOpenKit: (kitUid: string) => void;
}

export function getCategories(
  t: TFunction,
  player: IPlayerProfile,
  lists: ReturnType<typeof sortOwnedGear>,
  { onEquip, onDelete, onRepair, onOpenKit }: IGearHandlers,
): Record<CategoryIdType, IGearCategoryProps> {
  const { repairKitUid, isSpinningRod, hiddenHookCount } = lists;

  const equipAs = (type: GearTypeType) => (item: IGearItemBase) =>
    onEquip(type, item, item.uid);
  const repairAs = (type: 'rod' | 'reel') =>
    repairKitUid
      ? ({ uid }: IGearItemBase) => {
          if (uid) void onRepair(repairKitUid, uid, type);
        }
      : undefined;

  return {
    rods: {
      type: 'rod',
      title: t('shop.tabs.rods'),
      items: lists.rods,
      currentUid: player.equippedRodUid,
      onEquip: equipAs('rod'),
      onDelete,
      onRepair: repairAs('rod'),
    },
    reels: {
      type: 'reel',
      title: t('shop.tabs.reels'),
      items: lists.reels,
      currentUid: player.equippedReelUid,
      onEquip: equipAs('reel'),
      onDelete,
      onRepair: repairAs('reel'),
    },
    lines: {
      type: 'line',
      title: t('shop.tabs.lines'),
      items: lists.lines,
      currentUid: player.equippedLineUid,
      onEquip: equipAs('line'),
      onDelete,
    },
    hooks: {
      type: 'hook',
      title: t('shop.tabs.hooks'),
      items: lists.hooks,
      currentUid: player.equippedHookUid,
      onEquip: equipAs('hook'),
      onDelete,
      isSpinningActive: isSpinningRod,
      note:
        hiddenHookCount > 0 &&
        t(isSpinningRod ? 'gear.hiddenHooks' : 'gear.hiddenLures', {
          value: hiddenHookCount,
        }),
    },
    bait: {
      type: 'bait',
      title: t('hud.bait'),
      items: lists.baits,
      currentId: player.activeBait || 'worm',
      onEquip: equipAs('bait'),
      isUnavailable: isSpinningRod,
      unavailableMessage: t('gear.notAvailableForSpinning'),
    },
    groundbait: {
      type: 'groundbait',
      title: t('hud.groundbait'),
      items: lists.groundbaits,
      currentId: player.activeGroundbait || 'none',
      onEquip: equipAs('groundbait'),
    },
    gadgets: {
      type: 'gadget',
      title: t('shop.tabs.gadgets'),
      items: lists.gadgets,
      currentId: 'echo_sounder',
      onEquip: ({ id, uid }) => {
        if (id === 'repair_kit' && uid) onOpenKit(uid);
      },
    },
  };
}
