import type {
  GearTypeType,
  IGearAction,
  IGearItemBase,
  IHookConfig,
  ILineConfig,
  IPlayerProfile,
  IReelConfig,
  IRodConfig,
  IOwnedGearItem,
} from '../types';
import {
  BAITS,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '../configs/game';
import { countBaits, isLure } from './bait.util';

const preserveValidGearSelection = (
  localUid: string | null,
  serverUid: string | null,
  allGearItems: IOwnedGearItem[],
) => {
  if (!localUid) return serverUid;
  const item = allGearItems.find((gi: IOwnedGearItem) => gi.uid === localUid);

  if (
    item &&
    !item.isBroken &&
    (item.condition === undefined ||
      item.condition === null ||
      item.condition > 0)
  ) {
    return localUid;
  }

  return serverUid;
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

const findOwned = (player: IPlayerProfile, uid: string | null) =>
  uid ? player.gearItems.find((g: IOwnedGearItem) => g.uid === uid) : undefined;

export const resolveEquippedGear = (player: IPlayerProfile) => {
  const rodInst = findOwned(player, player.equippedRodUid);
  const reelInst = findOwned(player, player.equippedReelUid);
  const lineInst = findOwned(player, player.equippedLineUid);
  const hookInst = findOwned(player, player.equippedHookUid);

  const rodCfg = rodInst && SHOP_RODS.find((r) => r.id === rodInst.itemId);
  const reelCfg = reelInst && SHOP_REELS.find((r) => r.id === reelInst.itemId);
  const lineCfg = lineInst && SHOP_LINES.find((l) => l.id === lineInst.itemId);
  const hookCfg = hookInst && SHOP_HOOKS.find((h) => h.id === hookInst.itemId);

  const rod = rodCfg ? { ...rodCfg, ...rodInst } : null;
  const reel = reelCfg ? { ...reelCfg, ...reelInst } : null;
  const line = lineCfg ? { ...lineCfg, ...lineInst } : null;
  const hook = hookCfg ? { ...hookCfg, ...hookInst } : null;

  return {
    rod,
    reel,
    line,
    hook,
    hookItemId: hookInst?.itemId ?? null,
    lineMeters: lineInst?.meters ?? lineCfg?.totalLength ?? 0,
    maxWeight: Math.min(
      rod?.maxWeight ?? Infinity,
      reel?.maxWeight ?? Infinity,
      line?.maxWeight ?? Infinity,
      hook?.maxWeight ?? Infinity,
    ),
  };
};

export const isWornOut = ({
  isBroken,
  condition,
}: Pick<IGearItemBase, 'isBroken' | 'condition'>): boolean =>
  !!isBroken || condition === 0;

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
    : (player.consumables.find((c) => c.itemId === id && c.itemType === 'bait')
        ?.quantity ?? 0) > 0;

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
  const isSpinning =
    SHOP_RODS.find((rod) => rod.id === id)?.rodCategory === 'spinning';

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
