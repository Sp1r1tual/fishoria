import type { IPlayerProfile, IOwnedGearItem } from '../types';
import {
  BAITS,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '../configs/game';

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

/**
 * The player's equipped tackle: each piece is its shop config merged with
 * the owned instance (condition, line meters), or null when not equipped.
 */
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
    /** The heaviest fish the weakest piece can hold. */
    maxWeight: Math.min(
      rod?.maxWeight ?? Infinity,
      reel?.maxWeight ?? Infinity,
      line?.maxWeight ?? Infinity,
      hook?.maxWeight ?? Infinity,
    ),
  };
};

/** The active bait (or lure) and whether the player still has any. */
export const resolveActiveBait = (player: IPlayerProfile) => {
  const id = player.activeBait || 'worm';
  const isLure = id.startsWith('lure_');

  const name = isLure
    ? SHOP_HOOKS.find((h) => h.id === id)?.name || 'Lure'
    : BAITS[id]?.name || 'Bait';

  const isAvailable = isLure
    ? player.gearItems.some((g: IOwnedGearItem) => g.itemId === id)
    : (player.consumables.find((c) => c.itemId === id && c.itemType === 'bait')
        ?.quantity ?? 0) > 0;

  return { id, isLure, name, isAvailable };
};
