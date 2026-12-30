import type { TFunction } from 'i18next';

import type {
  IBreakGearPayload,
  ILakeSceneCallbacks,
  IOverload,
  IPlayerProfile,
  ToastType,
} from '@/common/types';

import type { useGameAudio } from '@/hooks/audio/useGameAudio';
import { store } from '@/store/store';
import { selectIsModerator } from '@/store/slices/authSlice';
import {
  setCatch,
  setDepth,
  setLossEvent,
  setPhase,
  setTension,
  setThrownGroundbait,
} from '@/store/slices/gameSlice';
import { addToast } from '@/store/slices/uiSlice';

import { getLesson, readProgress } from '@/components/Rudi/rudi-progress';

import { getEscapeLoss } from '@/game/domain/mechanics/escape-loss';
import { GameEvents } from '@/game/engine/GameEvents';

import { GAME_CHANCES } from '@/common/configs/game';
import { showBiteNotification } from '@/common/notifications/bite-notification';
import { isLure } from '@/common/utils/bait.util';
import { formatWeight } from '@/common/utils/fish.utils';
import { getWeakestPart, resolveEquippedGear } from '@/common/utils/gear.util';
import { formatDecimal } from '@/common/utils/number.util';

const LOSS_BY_ESCAPE = {
  slack: 'escape',
  strain: 'strain',
  heavy: 'heavy',
  late: 'late',
  weak: 'weak',
} as const;

const SNAG_LOST_METERS = 10;
/** A run of the fish is explained to beginners only. */
const RUN_HINT_MAX_LEVEL = 5;

interface ISceneLinks {
  lakeId: string;
  getPlayer: () => IPlayerProfile | undefined;
  getAudio: () => ReturnType<typeof useGameAudio>;
  getT: () => TFunction;
  breakGear: (loss: IBreakGearPayload) => void;
  onDebugToggle: (isVisible: boolean) => void;
  onEchoSounderToggle: (isVisible: boolean) => void;
  onSnagToggle: (isActive: boolean) => void;
}

/** What the rest of the game does when something happens on the lake. */
export function createSceneCallbacks({
  lakeId,
  getPlayer,
  getAudio,
  getT,
  breakGear,
  onDebugToggle,
  onEchoSounderToggle,
  onSnagToggle,
}: ISceneLinks): ILakeSceneCallbacks {
  const { dispatch, getState } = store;
  const shownWarnings = new Set<string>();
  /** The wear of this cast that the server does not know of yet. */
  const wear = { rodDamage: 0, reelDamage: 0 };
  let hookedWeight = 0;
  let lastTension = -1;
  let lastDepth = -1;
  let lastStrain = 0;
  let lastPulse = 0;

  const hasWear = () => wear.rodDamage > 0 || wear.reelDamage > 0;
  const forgetWear = () => Object.assign(wear, { rodDamage: 0, reelDamage: 0 });

  const showToast = (
    type: ToastType,
    key: string,
    params?: IOverload,
    duration?: number,
  ) =>
    dispatch(addToast({ type, message: getT()(key, { ...params }), duration }));

  const showOnce = (type: ToastType, key: string) => {
    if (shownWarnings.has(key)) return;
    shownWarnings.add(key);
    showToast(type, key);
  };

  const getGearName = (part: string, itemId?: string | null) =>
    getT()(itemId ? `gear_items.${itemId}.name` : `gear.${part}`);

  const describeRig = () => {
    const player = getPlayer();
    const baitId = player?.activeBait || 'worm';
    const hookName = getGearName(
      'hook',
      player && resolveEquippedGear(player).hookItemId,
    );
    const isLureOn = isLure(baitId);
    const baitName = isLureOn ? hookName : getT()(`baits.${baitId}.name`);
    return {
      baitId,
      isLureOn,
      baitName,
      rigNames: isLureOn ? [hookName] : [baitName, hookName],
    };
  };

  const describeOverload = (): IOverload | undefined => {
    const player = getPlayer();
    const part = player && getWeakestPart(player);
    if (!part) return undefined;
    return {
      weight: formatWeight(hookedWeight),
      limit: formatDecimal(part.maxWeight),
      item: getT()(`gear_items.${part.itemId}.name`),
    };
  };

  // Rudi explains everything until the first fish: the usual messages about
  // the same would only be in the way.
  const isTaught = () => {
    const pupil = getPlayer();
    return !!pupil && getLesson(pupil, readProgress(pupil.id)) === 'fish';
  };

  const loseEscaped = (
    escapeReason: keyof typeof LOSS_BY_ESCAPE,
    wasHooked: boolean,
  ) => {
    const { baitId, isLureOn, baitName, rigNames } = describeRig();
    const { isHookLost, isBaitLost } = getEscapeLoss({
      isLure: isLureOn,
      wasHooked,
    });
    const isItemLost = isHookLost || isBaitLost;
    const reason = LOSS_BY_ESCAPE[escapeReason];

    if (!isItemLost && !isTaught()) {
      showToast('warning', `loss.${reason}.msg`, describeOverload(), 5000);
    }
    if (!isItemLost && !hasWear()) return;

    breakGear({
      type: isHookLost ? 'hook' : 'bait',
      baitId: isItemLost ? baitId : undefined,
      ...wear,
    });
    if (isHookLost || (isBaitLost && !isTaught())) {
      dispatch(
        setLossEvent({
          reason: isHookLost ? 'hook' : reason,
          overload: describeOverload(),
          itemNames: isHookLost ? rigNames : [baitName],
        }),
      );
    }
  };

  return {
    onTensionChange: (tension, isFishPulling) => {
      const { value, strain, isOverloaded, isBroken, escapeProgress } = tension;
      getAudio().onTensionChange(value, isFishPulling);
      GameEvents.emit('tension', {
        value,
        isOverloaded,
        escapeProgress,
        isFishPulling,
        strain,
      });

      const isOverpulled = strain > lastStrain;
      lastStrain = strain;
      const pulse = isOverpulled ? 35 : isFishPulling ? 10 : 0;
      const pulsePauseMs = isOverpulled ? 150 : 320 - value * 180;
      if (pulse > 0 && Date.now() - lastPulse > pulsePauseMs) {
        lastPulse = Date.now();
        navigator.vibrate?.(pulse);
      }

      if (isOverloaded && !shownWarnings.has('overload')) {
        shownWarnings.add('overload');
        showToast('warning', 'game.overload_warning', describeOverload());
      }
      if (Math.abs(lastTension - value) > 0.05 || isBroken) {
        lastTension = value;
        dispatch(setTension({ value, broken: isBroken }));
      }
    },
    onDepthChange: (depthM) => {
      if (Math.abs(lastDepth - depthM) <= 0.05) return;
      lastDepth = depthM;
      dispatch(setDepth(depthM));
    },
    onBite: () => {
      getAudio().onBite();
      if (getState().settings.biteNotifications) {
        const t = getT();
        showBiteNotification(
          t('notifications.bite.title'),
          t('notifications.bite.body'),
        );
      }
      navigator.vibrate?.([200, 100, 200]);
    },
    onCatch: (result) => {
      getAudio().onCatch();
      const player = getPlayer();
      const isTooHeavy =
        !!player && result.weight > resolveEquippedGear(player).maxWeight;
      dispatch(
        setCatch(
          result.type === 'fish'
            ? { ...result, ...wear, tackleStrengthExceeded: isTooHeavy }
            : { ...result, ...wear },
        ),
      );
    },
    onLineBroke: (meters, type = 'line') => {
      const lostMeters = type === 'line' ? Math.round(meters) : undefined;
      getAudio().onLineBroke();
      const { baitId, rigNames } = describeRig();
      dispatch(
        setLossEvent({
          reason: 'tension',
          itemNames: rigNames,
          lostMeters,
          overload: describeOverload(),
        }),
      );
      breakGear({ type, baitId, lostMeters, ...wear });
    },
    onGearBroke: (type) => {
      getAudio().onLineBroke();
      const player = getPlayer();
      const broken = player && resolveEquippedGear(player)[type];
      dispatch(
        setLossEvent({
          reason: 'tension',
          itemNames: [getGearName(type, broken?.itemId)],
          overload: describeOverload(),
        }),
      );
      breakGear({ type, ...wear });
    },
    onPhaseChange: (phase, wasHooked = false, escapeReason = 'slack') => {
      getAudio().onPhaseChange(phase);
      if (phase === 'escaped') {
        GameEvents.emit('escaped', escapeReason);
        loseEscaped(escapeReason, wasHooked);
      }
      GameEvents.emit('phase', phase);
      dispatch(setPhase(phase));
    },
    onCast: () => {
      getAudio().onCast();
      forgetWear();
    },
    onHookFish: (weight) => {
      hookedWeight = weight;
      shownWarnings.delete('overload');
    },
    onPlayerReeling: (isReeling) => {
      getAudio().onReelingState(isReeling);
      GameEvents.emit('playerReeling', isReeling);
    },
    onTimeOfDayChange: (timeOfDay) =>
      getAudio().onTimeOfDayChange(lakeId, timeOfDay),
    canDebug: () => selectIsModerator(getState()),
    onDebugToggle,
    onEchoSounderToggle,
    onGearDamaged: (rodDamage, reelDamage) => {
      wear.rodDamage += rodDamage;
      wear.reelDamage += reelDamage;
    },
    onSnagStart: () => onSnagToggle(true),
    onSnagEnd: (isFreed) => {
      onSnagToggle(false);
      if (isFreed) return;

      getAudio().onLineBroke();
      const { baitId, rigNames } = describeRig();
      const lostMeters = SNAG_LOST_METERS;
      dispatch(
        setLossEvent({ reason: 'snag', itemNames: rigNames, lostMeters }),
      );
      breakGear({ type: 'line', baitId, lostMeters, ...wear });
    },
    onHint: (hint) => {
      if (hint === 'run') {
        navigator.vibrate?.(60);
        const level = getPlayer()?.level ?? 1;
        if (level > RUN_HINT_MAX_LEVEL || isTaught()) return;
      }
      if (hint.startsWith('strike')) showToast('warning', `hints.${hint}`);
      else showOnce('info', `hints.${hint}`);
    },
    onCastError: (messageKey) => {
      if (messageKey === 'error.low_line') showOnce('warning', messageKey);
      // Else nothing is cast, and silence looks like a broken game. Of equal
      // errors only one is on the screen at a time.
      else showToast('error', messageKey);
    },
    onResetCast: (prevPhase) => {
      if (
        prevPhase !== 'waiting' &&
        prevPhase !== 'bite' &&
        prevPhase !== 'reeling'
      )
        return;

      const player = getPlayer();
      if (!player) return;

      // The wear is sent once, here: the next cast starts from zero.
      const cast = { ...wear };
      const isWorn = hasWear();
      forgetWear();

      const { activeBait } = player;
      if (
        activeBait &&
        !isLure(activeBait) &&
        Math.random() < GAME_CHANCES.baitFallOffOnReset
      ) {
        breakGear({ type: 'bait', baitId: activeBait, ...cast });
        showToast('info', 'game.bait_fell_off');
        return true;
      }

      // Reeling in early must still wear the gear.
      if (isWorn) breakGear({ type: 'bait', ...cast });
      return false;
    },
    onGroundbaitExpired: () => {
      dispatch(setThrownGroundbait(null));
      showToast('info', 'game.groundbait_expired');
    },
  };
}
