import type {
  GearTypeType,
  IGearAction,
  IGearItemBase,
  IHookConfig,
  ILineConfig,
  IPlayerProfile,
  IReelConfig,
  IRodConfig,
  ShopGearType,
  IOwnedGearItem,
} from '../types';
import { BAITS, findGear, GROUNDBAITS, SHOP_HOOKS } from '../configs/game';
import { countBaits, isLure } from './bait.util';

type TackleType = Exclude<ShopGearType, 'gadget'>;

export const isWornOut = ({
  isBroken,
  condition,
}: Pick<IGearItemBase, 'isBroken' | 'condition'>): boolean =>
  !!isBroken || (condition != null && condition <= 0);

const preserveValidGearSelection = (
  localUid: string | null,
  serverUid: string | null,
  gearItems: IOwnedGearItem[],
) => {
  const item = gearItems.find(({ uid }) => uid === localUid);
  return item && !isWornOut(item) ? localUid : serverUid;
};

export const updateProfilePreservingGear = (
  old: IPlayerProfile | undefined,
  data: IPlayerProfile,
): IPlayerProfile => {
  if (!old) return data;

  return {
    ...data,
    // Given once, and shown only when the player leaves the lake.
    dailyReward: data.dailyReward ?? old.dailyReward,
    activeBait: old.activeBait,
    activeGroundbait: old.activeGroundbait,
    equippedRodUid: preserveValidGearSelection(
      old.equippedRodUid,
      data.equippedRodUid,
      data.gearItems,
    ),
    equippedReelUid: preserveValidGearSelection(
      old.equippedReelUid,
      data.equippedReelUid,
      data.gearItems,
    ),
    equippedLineUid: preserveValidGearSelection(
      old.equippedLineUid,
      data.equippedLineUid,
      data.gearItems,
    ),
    equippedHookUid: preserveValidGearSelection(
      old.equippedHookUid,
      data.equippedHookUid,
      data.gearItems,
    ),
  };
};

const findEquipped = <T extends TackleType>(
  player: IPlayerProfile,
  type: T,
  uid: string | null,
) => {
  const owned = player.gearItems.find((item) => item.uid === uid);
  const config = owned && findGear(type, owned.itemId);
  return config ? { ...config, ...owned } : null;
};

export const resolveEquippedGear = (player: IPlayerProfile) => {
  const rod = findEquipped(player, 'rod', player.equippedRodUid);
  const reel = findEquipped(player, 'reel', player.equippedReelUid);
  const line = findEquipped(player, 'line', player.equippedLineUid);
  const hook = findEquipped(player, 'hook', player.equippedHookUid);
  const limits = [rod, reel, line, hook].map((part) => part?.maxWeight);

  return {
    rod,
    reel,
    line,
    hook,
    hookItemId: hook?.itemId ?? null,
    lineMeters: line?.meters ?? line?.totalLength ?? 0,
    maxWeight: Math.min(...limits.map((limit) => limit ?? Infinity)),
  };
};

/** Anything that is sold, by the type under which the server knows it. */
export const findGoods = (type: GearTypeType, id: string) => {
  if (type === 'bait') return BAITS[id];
  if (type === 'groundbait') return GROUNDBAITS[id];
  return findGear(type === 'repair_kit' ? 'gadget' : type, id);
};

/** Whether it can be cast: a spinning rod goes only with a lure. */
export const isTackleReady = ({
  rod,
  reel,
  line,
  hook,
}: {
  rod: IRodConfig | null;
  reel: IReelConfig | null;
  line: ILineConfig | null;
  hook: IHookConfig | null;
}): boolean => {
  if (!rod || !reel || !line || !hook) return false;
  if (isWornOut(rod) || isWornOut(reel)) return false;
  return (rod.rodCategory === 'spinning') === (hook.rigType === 'spinning');
};

export const getWeakestPart = (player: IPlayerProfile) => {
  const { rod, reel, line, hook } = resolveEquippedGear(player);
  return [line, hook, reel, rod]
    .filter((part) => part !== null)
    .reduce<{ itemId: string; maxWeight: number } | null>(
      (weakest, part) =>
        weakest && weakest.maxWeight <= part.maxWeight ? weakest : part,
      null,
    );
};

export const resolveActiveBait = (player: IPlayerProfile) => {
  const id = player.activeBait || 'worm';
  const isAvailable = isLure(id)
    ? player.gearItems.some((g: IOwnedGearItem) => g.itemId === id)
    : countBaits(player.consumables).baitCounts[id] > 0;

  return { id, isAvailable };
};

const findOwnedHook = (
  player: IPlayerProfile,
  fits: (rig: string) => boolean,
) =>
  SHOP_HOOKS.flatMap(({ id, rigType }) => {
    if (!rigType || !fits(rigType)) return [];
    return player.gearItems.find(({ itemId }) => itemId === id) ?? [];
  })[0];

/**
 * All that changes when the player takes this thing: a spinning rod needs a
 * lure, and a classic one a hook and a bait.
 */
export const getEquips = (
  player: IPlayerProfile,
  type: GearTypeType,
  id: string,
  uid: string | null = null,
): IGearAction[] => {
  if (type === 'groundbait')
    return [{ targetType: 'groundbait', targetId: id }];
  if (type === 'bait') return [{ targetType: 'bait', targetId: id }];
  if (type === 'gadget' || type === 'repair_kit') return [];

  const equips: IGearAction[] = [{ targetType: type, uid }];

  if (type === 'hook' && isLure(id)) {
    equips.push({ targetType: 'bait', targetId: id });
  }
  if (type !== 'rod') return equips;

  const activeBait = player.activeBait || 'worm';
  const isSpinning = findGear('rod', id)?.rodCategory === 'spinning';

  if (isSpinning) {
    const lure = isLure(activeBait)
      ? player.gearItems.find(({ itemId }) => itemId === activeBait)
      : findOwnedHook(player, (rig) => rig === 'spinning');
    if (lure && lure.uid !== player.equippedHookUid) {
      equips.push({ targetType: 'hook', uid: lure.uid });
    }
    if (lure && lure.itemId !== activeBait) {
      equips.push({ targetType: 'bait', targetId: lure.itemId });
    }
  } else if (isLure(activeBait)) {
    const hook = findOwnedHook(player, (rig) => rig === 'float');
    const { baitCounts } = countBaits(player.consumables);
    const bait = Object.keys(BAITS).find((baitId) => baitCounts[baitId] > 0);
    equips.push(
      { targetType: 'hook', uid: hook?.uid ?? null },
      { targetType: 'bait', targetId: bait ?? 'worm' },
    );
  }
  return equips;
};
