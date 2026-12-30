import type { IGearItemBase, IPlayerProfile } from '@/common/types';

import {
  BAITS,
  findGear,
  GROUNDBAITS,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '../configs/game';
import { countBaits, isLure } from './bait.util';
import { findGoods } from './gear.util';

const REPAIR_KIT = 'repair_kit';
const FULL_LINE_METERS = 300;

const isWhole = ({ condition }: IGearItemBase) => (condition ?? 100) >= 100;
const isFullLine = ({ meters, totalLength }: IGearItemBase) =>
  meters === null || (meters ?? 0) >= (totalLength ?? FULL_LINE_METERS);

/** The things lie as in the shop: kind after kind, the cheapest first. */
const byShop =
  (shop: readonly { id: string }[]) => (a: IGearItemBase, b: IGearItemBase) =>
    shop.findIndex(({ id }) => id === a.id) -
    shop.findIndex(({ id }) => id === b.id);

/**
 * New things of one kind lie in one stack, without a word about their state.
 * The one in use answers for its stack, or nobody would see it is chosen.
 */
const stack = (
  items: IGearItemBase[],
  isAlike: (item: IGearItemBase) => boolean,
  equippedUid?: string | null,
): IGearItemBase[] => {
  const single = items.filter((item) => !isAlike(item));
  const stacks = new Map<string, IGearItemBase>();
  for (const item of items.filter(isAlike)) {
    const known = stacks.get(item.id);
    const face = !known || item.uid === equippedUid ? item : known;
    stacks.set(item.id, {
      ...face,
      condition: undefined,
      meters: undefined,
      count: (known?.count ?? 0) + 1,
    });
  }
  return [...single, ...stacks.values()];
};

/** All that the player has, as the gear page shows it. */
export function sortOwnedGear(player: IPlayerProfile) {
  const owned = player.gearItems.flatMap((item): IGearItemBase[] => {
    const base = findGoods(item.itemType, item.itemId);
    return base ? [{ ...base, ...item, id: item.itemId }] : [];
  });
  const pick = (type: string) =>
    owned.filter(({ id, itemType }) =>
      type === REPAIR_KIT ? id === type : itemType === type,
    );

  const rods = pick('rod').sort(byShop(SHOP_RODS));
  const isSpinningRod =
    rods.find(({ uid }) => uid === player.equippedRodUid)?.rodCategory ===
    'spinning';

  const allHooks = pick('hook');
  const hooks = allHooks.filter(
    ({ rigType }) => !rigType || (rigType === 'spinning') === isSpinningRod,
  );

  const kits = stack(pick(REPAIR_KIT), isWhole).map((kit) => ({
    ...kit,
    condition: kit.condition ?? 100,
  }));
  const echoSounder = findGear('gadget', 'echo_sounder');
  // The least worn one mends the most.
  const [bestKit] = [...kits].sort((a, b) => b.condition - a.condition);

  const { baitCounts, groundbaitCounts } = countBaits(player.consumables);

  return {
    rods,
    reels: pick('reel').sort(byShop(SHOP_REELS)),
    lines: stack(pick('line'), isFullLine, player.equippedLineUid).sort(
      byShop(SHOP_LINES),
    ),
    hooks: stack(hooks, isWhole, player.equippedHookUid).sort(
      byShop(SHOP_HOOKS),
    ),
    hiddenHookCount: allHooks.length - hooks.length,
    gadgets:
      player.hasEchoSounder && echoSounder ? [...kits, echoSounder] : kits,
    baits: Object.entries(BAITS)
      .filter(([id]) => baitCounts[id] > 0 && isLure(id) === isSpinningRod)
      .map(([id, bait]) => ({ ...bait, id, count: baitCounts[id] })),
    groundbaits: Object.entries(GROUNDBAITS)
      .filter(([id]) => groundbaitCounts[id] > 0)
      .map(([id, mix]) => ({ ...mix, id, count: groundbaitCounts[id] })),
    repairable: owned
      .filter(
        (item) =>
          (item.itemType === 'rod' || item.itemType === 'reel') &&
          !isWhole(item),
      )
      .sort((a, b) => (a.condition ?? 0) - (b.condition ?? 0)),
    repairKitUid: bestKit?.uid,
    isSpinningRod,
  };
}
