import type {
  IGearItemBase,
  IOwnedGearItem,
  IPlayerProfile,
} from '@/common/types';

import {
  BAITS,
  GROUNDBAITS,
  SHOP_GADGETS,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '../configs/game';
import { countBaits, isLure } from './bait.util';

const REPAIR_KIT = 'repair_kit';
const FULL_LINE_METERS = 300;
const KIND_ORDER = ['float', 'spinning', 'feeder'];

const SHOPS: Partial<Record<string, readonly { id: string }[]>> = {
  rod: SHOP_RODS,
  reel: SHOP_REELS,
  line: SHOP_LINES,
  hook: SHOP_HOOKS,
  [REPAIR_KIT]: SHOP_GADGETS,
};

const getKind = ({ itemId, itemType }: IOwnedGearItem) =>
  itemId === REPAIR_KIT ? REPAIR_KIT : itemType;

const isWhole = ({ condition }: IGearItemBase) => (condition ?? 100) >= 100;
const isFullLine = ({ meters, totalLength }: IGearItemBase) =>
  meters === null || (meters ?? 0) >= (totalLength ?? FULL_LINE_METERS);

const byPrice = (a: IGearItemBase, b: IGearItemBase) =>
  (a.price ?? 0) - (b.price ?? 0);
const byKindAndPrice =
  (getItemKind: (item: IGearItemBase) => string | undefined) =>
  (a: IGearItemBase, b: IGearItemBase) =>
    KIND_ORDER.indexOf(getItemKind(a) ?? '') -
      KIND_ORDER.indexOf(getItemKind(b) ?? '') || byPrice(a, b);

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
    const base = SHOPS[getKind(item)]?.find(({ id }) => id === item.itemId);
    return base ? [{ ...base, ...item, id: item.itemId }] : [];
  });
  const pick = (type: string) =>
    owned.filter(({ id, itemType }) =>
      type === REPAIR_KIT ? id === type : itemType === type,
    );

  const rods = pick('rod').sort(byKindAndPrice((rod) => rod.rodCategory));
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
  const echoSounder = SHOP_GADGETS.find(({ id }) => id === 'echo_sounder');
  // The least worn one mends the most.
  const [bestKit] = [...kits].sort((a, b) => b.condition - a.condition);

  const { baitCounts, groundbaitCounts } = countBaits(player.consumables);

  return {
    rods,
    reels: pick('reel').sort(byPrice),
    lines: stack(pick('line'), isFullLine, player.equippedLineUid).sort(
      byPrice,
    ),
    hooks: stack(hooks, isWhole, player.equippedHookUid).sort(
      byKindAndPrice((hook) => hook.rigType),
    ),
    hiddenHookCount: allHooks.length - hooks.length,
    gadgets:
      player.hasEchoSounder && echoSounder ? [...kits, echoSounder] : kits,
    baits: Object.entries(BAITS)
      .filter(([id]) => baitCounts[id] > 0 && isLure(id) === isSpinningRod)
      .map(([id, bait]) => ({ ...bait, id, count: baitCounts[id] })),
    groundbaits: Object.entries(GROUNDBAITS)
      .filter(([id]) => groundbaitCounts[id] > 0 || id === 'none')
      .map(([id, mix]) => ({ ...mix, id, count: groundbaitCounts[id] ?? 0 })),
    repairable: owned.filter(
      ({ itemType, condition }) =>
        (itemType === 'rod' || itemType === 'reel') &&
        condition !== undefined &&
        condition < 100,
    ),
    repairKitUid: bestKit?.uid,
    isSpinningRod,
  };
}
