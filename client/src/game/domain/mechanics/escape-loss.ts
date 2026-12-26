import { ESCAPE_LOSS } from '@/common/configs/game';

interface IEscapeParams {
  isLure: boolean;
  wasHooked: boolean;
}

interface IEscapeLoss {
  isHookLost: boolean;
  isBaitLost: boolean;
}

/** What a fish takes along when it gets off; a lure is the hook itself. */
export function getEscapeLoss({
  isLure,
  wasHooked,
}: IEscapeParams): IEscapeLoss {
  const { hookChance, lureChance, missedBaitChance } = ESCAPE_LOSS;
  const isHookLost =
    wasHooked && Math.random() < (isLure ? lureChance : hookChance);
  const isBaitLost = !isLure && (wasHooked || Math.random() < missedBaitChance);
  return { isHookLost, isBaitLost };
}
