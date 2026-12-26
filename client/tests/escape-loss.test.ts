import { afterEach, describe, expect, it, vi } from 'vitest';

import { ESCAPE_LOSS } from '@/common/configs/game';
import { getEscapeLoss } from '@/game/domain/mechanics/escape-loss';

const roll = (value: number) => vi.spyOn(Math, 'random').mockReturnValue(value);

describe('getEscapeLoss', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('takes the bait of a hooked fish always and the hook rarely', () => {
    const params = { isLure: false, wasHooked: true };
    roll(ESCAPE_LOSS.hookChance);
    expect(getEscapeLoss(params)).toEqual({
      isHookLost: false,
      isBaitLost: true,
    });
    roll(ESCAPE_LOSS.hookChance - 0.01);
    expect(getEscapeLoss(params)).toEqual({
      isHookLost: true,
      isBaitLost: true,
    });
  });

  it('takes a lure even more rarely, and there is no bait on it', () => {
    const params = { isLure: true, wasHooked: true };
    expect(ESCAPE_LOSS.lureChance).toBeLessThan(ESCAPE_LOSS.hookChance);
    roll(ESCAPE_LOSS.lureChance);
    expect(getEscapeLoss(params).isHookLost).toBe(false);
    roll(ESCAPE_LOSS.lureChance - 0.01);
    expect(getEscapeLoss(params)).toEqual({
      isHookLost: true,
      isBaitLost: false,
    });
  });

  it('never takes the hook of a missed bite', () => {
    roll(0);
    for (const isLure of [true, false]) {
      expect(getEscapeLoss({ isLure, wasHooked: false })).toEqual({
        isHookLost: false,
        isBaitLost: !isLure,
      });
    }
  });
});
