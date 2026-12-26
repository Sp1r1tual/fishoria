import {
  FISH_BAITS,
  PREDATORS_ON_LURES,
} from '../../common/configs/fish.config';
import {
  TACKLE_MAX_WEIGHT,
  getRigType,
  isSpinningRod,
  type RigType,
} from '../../common/configs/tackle.config';

/**
 * A good angler can land a fish somewhat heavier than the tackle is made for.
 * In a simulation of the client's own fights nobody has landed one heavier by
 * 1.75 times; the rest is a reserve, so that no honest fish is refused.
 */
const TACKLE_RESERVE = 2;

/**
 * How long a catch takes at the very least, on the average: a lucky one can be
 * quicker. A tireless bot in the best conditions needs twice as much.
 */
const PACE_COST = { baseSec: 3, byStrengthSec: 18 } as const;
const STRENGTH = { weakestKg: 0.1, tenfolds: 3 } as const;

/**
 * How far the catches may run ahead of the time they need. Lucky fish and slow
 * requests give up to 17 s even to that bot.
 */
const MAX_HASTE_MS = 60_000;

interface IOwnedTackle {
  uid: string;
  itemType: string;
  itemId: string;
  isBroken: boolean;
}

interface IEquipped {
  equippedRodUid: string | null;
  equippedReelUid: string | null;
  equippedLineUid: string | null;
  equippedHookUid: string | null;
}

const getMaxWeight = ({ itemId }: { itemId: string }): number =>
  TACKLE_MAX_WEIGHT[itemId] ?? 0;

const strongest = (items: IOwnedTackle[]): number =>
  Math.max(0, ...items.map(getMaxWeight));

export const takesBait = (speciesId: string, baitId: string): boolean =>
  getRigType(baitId) === 'spinning'
    ? PREDATORS_ON_LURES.has(speciesId)
    : (FISH_BAITS[speciesId]?.includes(baitId) ?? false);

/**
 * The heaviest fish the player could land this way with what they have, kg; 0
 * without a full set. What is equipped does not matter: a player may change
 * the tackle while the catch is on its way.
 */
export const getHeaviestCatch = (
  items: IOwnedTackle[],
  method: RigType,
  baitId: string,
): number => {
  const find = (type: string, isRight: (itemId: string) => boolean) =>
    strongest(
      items.filter(
        (item) =>
          item.itemType === type && !item.isBroken && isRight(item.itemId),
      ),
    );
  const isSpinning = method === 'spinning';

  return (
    TACKLE_RESERVE *
    Math.min(
      find('rod', (id) => isSpinningRod(id) === isSpinning),
      find('reel', () => true),
      find('line', () => true),
      find('hook', (id) =>
        isSpinning ? id === baitId : getRigType(id) === method,
      ),
    )
  );
};

/** What the tackle in use is made for, kg; Infinity without a full set. */
export const getEquippedLimit = (
  items: IOwnedTackle[],
  {
    equippedRodUid,
    equippedReelUid,
    equippedLineUid,
    equippedHookUid,
  }: IEquipped,
): number => {
  const uids = [
    equippedRodUid,
    equippedReelUid,
    equippedLineUid,
    equippedHookUid,
  ];
  const limits = uids.map((uid) => {
    const item = items.find((owned) => owned.uid === uid);
    return item ? getMaxWeight(item) : Infinity;
  });
  return limits.includes(Infinity) ? Infinity : Math.min(...limits);
};

const getPaceCostMs = (weight: number): number => {
  const strength = Math.log10(weight / STRENGTH.weakestKg) / STRENGTH.tenfolds;
  const share = Math.max(0, Math.min(1, strength));
  return (PACE_COST.baseSec + PACE_COST.byStrengthSec * share * share) * 1000;
};

/**
 * Adds a catch to the time the player's catches need. Returns when that time
 * is over, or null when they come faster than anybody could fish.
 */
export const addCatchTime = (
  busyUntil: number,
  weight: number,
  now: number,
): number | null => {
  const next = Math.max(busyUntil, now) + getPaceCostMs(weight);
  return next - now > MAX_HASTE_MS ? null : next;
};
