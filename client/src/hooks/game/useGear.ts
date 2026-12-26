import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';

import type {
  BaitTypeType,
  GearTypeType,
  IGearItemBase,
  IOwnedGearItem,
  IGearAction,
} from '@/common/types';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { useAppSelector, useAppDispatch } from '@/hooks/core/useAppStore';
import { PLAYER_KEYS, usePlayerQuery } from '@/queries/player.queries';
import {
  useEquipMutation,
  useRepairMutation,
  useDeleteMutation,
} from '@/queries/inventory.queries';
import { countBaits } from '@/common/utils/bait.util';
import { addToast } from '@/store/slices/uiSlice';

import { InventoryService } from '@/services/inventory.service';
import {
  SHOP_RODS,
  SHOP_REELS,
  SHOP_LINES,
  SHOP_HOOKS,
  GROUNDBAITS,
  BAITS,
  SHOP_GADGETS,
} from '@/common/configs/game';

type StackedItemType = IGearItemBase & { count?: number };

/** Same new things are one row with a number. */
class Stacks {
  private readonly counts: Record<string, number> = {};
  private readonly uids: Record<string, string> = {};

  /** The row stands for the one in use, else for the first one. */
  add({ id, uid }: IGearItemBase, isEquipped: boolean): void {
    this.counts[id] = (this.counts[id] ?? 0) + 1;
    if (uid && (isEquipped || !this.uids[id])) this.uids[id] = uid;
  }

  toList(shop: readonly { id: string }[]): StackedItemType[] {
    return Object.entries(this.counts).flatMap(([id, count]) => {
      const base = shop.find((item) => item.id === id);
      return base
        ? [{ ...base, id, uid: this.uids[id], count } as StackedItemType]
        : [];
    });
  }
}

interface IRepairModal {
  isOpen: boolean;
  kitUid: string | null;
}

export function useGear() {
  const navigate = useNavigate();
  const playClick = useClickSound();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { data: player } = usePlayerQuery();
  // Separate fields: the whole game slice changes with every tension tick.
  const phase = useAppSelector((s) => s.game.phase);
  const currentLakeId = useAppSelector((s) => s.game.currentLakeId);
  const [bufferedEquips, setBufferedEquips] = useState<
    Record<string, IGearAction>
  >({});
  const bufferedRef = useRef(bufferedEquips);
  const flushedRef = useRef(false);

  useEffect(() => {
    bufferedRef.current = bufferedEquips;
  }, [bufferedEquips]);

  useEffect(() => {
    return () => {
      if (flushedRef.current) return;
      const bufferArr = Object.values(bufferedRef.current);
      if (bufferArr.length > 0) {
        InventoryService.equip({ equips: bufferArr }).catch((error) => {
          console.error('Failed to save the gear', error);
          // Show what the server really has.
          queryClient.invalidateQueries({ queryKey: PLAYER_KEYS.profile() });
        });
        flushedRef.current = true;
      }
    };
  }, [queryClient]);
  const activeBait = player?.activeBait || 'worm';
  const activeGroundbait = player?.activeGroundbait || 'none';
  const { t } = useTranslation();

  const { baitCounts, groundbaitCounts } = useMemo(
    () => countBaits(player?.consumables),
    [player?.consumables],
  );

  const equipMutation = useEquipMutation();
  const repairMutation = useRepairMutation();
  const deleteMutation = useDeleteMutation();

  /** Waits for the player to confirm. */
  const [itemToDelete, setItemToDelete] = useState<IGearItemBase | null>(null);

  const [repairModal, setRepairModal] = useState<IRepairModal>({
    isOpen: false,
    kitUid: null,
  });

  /**
   * Seen at once. At the lake it goes to the queue of the game, at home the
   * changes are gathered here and sent together when the player leaves.
   */
  const equip = useCallback(
    (equips: IGearAction[]) => {
      if (currentLakeId) {
        equipMutation.mutate({ equips });
        return;
      }
      equipMutation.mutate({ equips, buffer: true });
      setBufferedEquips((prev) => ({
        ...prev,
        ...Object.fromEntries(equips.map((e) => [e.targetType, e])),
      }));
    },
    [currentLakeId, equipMutation],
  );

  const handleEquip = useCallback(
    (type: GearTypeType, _item: IGearItemBase, uid: string | null = null) => {
      if (phase !== 'idle') return;

      playClick();

      if (type === 'bait') {
        const baitId = _item.id as BaitTypeType;
        let equips: IGearAction[] = [];

        if (baitId.startsWith('lure_')) {
          const inst = player?.gearItems.find(
            (h: IOwnedGearItem) => h.itemId === baitId,
          );

          if (inst) {
            equips = [
              { targetType: 'hook', uid: inst.uid },
              { targetType: 'bait', targetId: baitId },
            ];
          }
        } else {
          equips = [{ targetType: 'bait', targetId: baitId }];
        }

        if (equips.length > 0) equip(equips);
        return;
      }

      if (type === 'groundbait') {
        equip([{ targetType: 'groundbait', targetId: _item.id }]);
        return;
      }

      try {
        const equips: {
          targetType: 'rod' | 'reel' | 'line' | 'hook' | 'bait';
          uid?: string | null;
          targetId?: string | null;
        }[] = [
          {
            targetType: type as Extract<
              GearTypeType,
              'rod' | 'reel' | 'line' | 'hook'
            >,
            uid,
          },
        ];

        if (type === 'hook' && _item.id.startsWith('lure_')) {
          equips.push({ targetType: 'bait', targetId: _item.id });
        }

        if (type === 'rod') {
          const _ownedItem = _item as unknown as IOwnedGearItem;
          const rodConfig = SHOP_RODS.find(
            (r) => r.id === (_ownedItem.itemId || _item.id),
          );
          const isSpinning = rodConfig?.rodCategory === 'spinning';
          const isSpinningBait = activeBait.startsWith('lure_');

          if (isSpinning && !isSpinningBait) {
            const ownedLures = SHOP_HOOKS.filter(
              (h) =>
                h.rigType === 'spinning' &&
                player?.gearItems.some(
                  (gi: IOwnedGearItem) => gi.itemId === h.id,
                ),
            );
            if (ownedLures.length > 0) {
              const matching = player?.gearItems.find(
                (inst: IOwnedGearItem) => inst.itemId === ownedLures[0].id,
              );
              if (matching) {
                equips.push({ targetType: 'hook', uid: matching.uid });
                equips.push({ targetType: 'bait', targetId: ownedLures[0].id });
              }
            }
          } else if (isSpinning && isSpinningBait) {
            const matching = player?.gearItems.find(
              (inst: IOwnedGearItem) => inst.itemId === activeBait,
            );
            if (matching && player?.equippedHookUid !== matching.uid) {
              equips.push({ targetType: 'hook', uid: matching.uid });
            }
          } else if (!isSpinning && isSpinningBait) {
            const ownedHooks = SHOP_HOOKS.filter(
              (h) =>
                h.rigType === 'float' &&
                player?.gearItems.some(
                  (gi: IOwnedGearItem) => gi.itemId === h.id,
                ),
            );
            if (ownedHooks.length > 0) {
              const matching = player?.gearItems.find(
                (inst: IOwnedGearItem) => inst.itemId === ownedHooks[0].id,
              );
              if (matching) {
                equips.push({ targetType: 'hook', uid: matching.uid });
              }
            } else {
              equips.push({ targetType: 'hook', uid: null });
            }

            const firstClassic = Object.keys(BAITS).find(
              (id) => (baitCounts[id] ?? 0) > 0,
            );
            // Out of bait: worms with a zero count, as for a player who has
            // used the last one. A lure would not fit this rod.
            equips.push({
              targetType: 'bait',
              targetId: firstClassic ?? 'worm',
            });
          }
        }

        equip(equips);
      } catch (error) {
        console.error('Failed to equip', error);
      }
    },
    [player, phase, activeBait, equip, playClick, baitCounts],
  );

  const confirmDelete = useCallback(async () => {
    const uid = itemToDelete?.uid;
    if (!uid || phase !== 'idle') return;
    setItemToDelete(null);

    // A queued change that points at the deleted item would make the server
    // reject the whole queue.
    setBufferedEquips((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([type, eq]) => [
          type,
          eq.uid === uid ? { ...eq, uid: null } : eq,
        ]),
      ),
    );
    try {
      await deleteMutation.mutateAsync({ uid });
    } catch (error) {
      console.error('Failed to delete', error);
    }
  }, [phase, itemToDelete, deleteMutation]);

  const handleRepair = useCallback(
    async (kitUid: string, targetUid: string, targetType: 'rod' | 'reel') => {
      // A second click would spend another repair before the first answer.
      if (phase !== 'idle' || repairMutation.isPending) return;
      playClick();
      try {
        await repairMutation.mutateAsync({ kitUid, targetUid, targetType });
        dispatch(
          addToast({
            message: t('gear.repairModal.success', 'Gear item repaired'),
            type: 'success',
          }),
        );
      } catch (error) {
        console.error('Failed to repair', error);
      }
      setRepairModal({ isOpen: false, kitUid: null });
    },
    [phase, repairMutation, playClick, dispatch, t],
  );

  const handleBack = useCallback(
    (onClose?: () => void) => {
      const bufferArr = Object.values(bufferedEquips);
      if (bufferArr.length > 0 && !flushedRef.current) {
        equipMutation.mutate({ equips: bufferArr });
        flushedRef.current = true;
      }

      if (onClose) onClose();
      else navigate('/');
    },
    [navigate, bufferedEquips, equipMutation],
  );

  /**
   * Main block for building inventory lists, optimized for performance (O(N)).
   * It iterates over `player.gearItems` exactly ONCE, sorting items into their respective categories,
   * and immediately stacks (combines) new/undamaged items.
   */
  const lists = useMemo(() => {
    const defaultRes = {
      rods: [] as IGearItemBase[],
      reels: [] as IGearItemBase[],
      lines: [] as StackedItemType[],
      hooks: [] as StackedItemType[],
      gadgets: [] as StackedItemType[],
      repairable: [] as IGearItemBase[],
      baits: [] as StackedItemType[],
      groundbaits: [] as StackedItemType[],
      isSpinningRod: false,
    };
    if (!player) return defaultRes;

    // We fetch the currently equipped rod to know its configuration (e.g., if it's a spinning rod).
    // This dictates whether we should display floats, lures, or standard hooks.
    const equippedRod = player.gearItems.find(
      (g: IOwnedGearItem) => g.uid === player.equippedRodUid,
    );
    const rodConfig = SHOP_RODS.find((r) => r.id === equippedRod?.itemId);
    const isSpinningRod = rodConfig?.rodCategory === 'spinning';
    const rodCategory = rodConfig?.rodCategory || 'float';

    const categoryOrder: Record<string, number> = {
      float: 0,
      spinning: 1,
      feeder: 2,
    };
    const rigOrder = categoryOrder;

    const rods: IGearItemBase[] = [];
    const reels: IGearItemBase[] = [];
    const repairable: IGearItemBase[] = [];

    // These arrays will store the final consolidated items
    const linesGrouped: StackedItemType[] = [];
    const hooksGrouped: StackedItemType[] = [];

    const lineStacks = new Stacks();
    const hookStacks = new Stacks();

    let repairKitCount = 0;
    let repairKitUid = '';
    const brokenRepairKits: IGearItemBase[] = [];

    // === SINGLE MASTER LOOP OVER ENTIRE INVENTORY ===
    for (const inst of player.gearItems) {
      if (inst.itemType === 'rod' || inst.itemType === 'reel') {
        const { itemType } = inst;
        const [shop, list] =
          itemType === 'rod' ? [SHOP_RODS, rods] : [SHOP_REELS, reels];
        const base = shop.find((item) => item.id === inst.itemId);

        if (base) {
          const item = { ...base, ...inst, id: inst.itemId } as IGearItemBase;
          list.push(item);

          if (item.condition !== undefined && item.condition < 100)
            repairable.push({ ...item, itemType });
        }
      } else if (inst.itemType === 'line') {
        const base = SHOP_LINES.find((r) => r.id === inst.itemId);
        if (base) {
          const item = { ...base, ...inst, id: inst.itemId } as IGearItemBase &
            IOwnedGearItem;
          const isEquipped = item.uid === player.equippedLineUid;
          const currentMeters = item.meters ?? 0;
          const totalLength = item.totalLength ?? 300;

          // If the fishing line is completely unused (equals the initial length),
          // increment its counter for stacked display (x1, x2, x3, etc.).
          // Otherwise, we store it as a separate distinct slot in the backpack.
          if (item.meters === null || currentMeters >= totalLength) {
            lineStacks.add(item, isEquipped);
          } else {
            linesGrouped.push(item);
          }
        }
      } else if (inst.itemType === 'hook') {
        const base = SHOP_HOOKS.find((h) => h.id === inst.itemId);

        if (base) {
          if (
            !base.rigType ||
            (rodCategory === 'spinning'
              ? base.rigType === 'spinning'
              : base.rigType !== 'spinning')
          ) {
            const item = {
              ...base,
              ...inst,
              id: inst.itemId,
            } as IGearItemBase & IOwnedGearItem;
            const isEquipped = item.uid === player.equippedHookUid;
            const currentCondition = item.condition ?? 100;

            if (item.condition === null || currentCondition >= 100) {
              hookStacks.add(item, isEquipped);
            } else {
              hooksGrouped.push(item);
            }
          }
        }
      } else if (inst.itemId === 'repair_kit') {
        const base = SHOP_GADGETS.find((i) => i.id === 'repair_kit');
        if (base) {
          const item = {
            ...base,
            uid: inst.uid,
            id: inst.itemId,
            condition: inst.condition,
          } as IGearItemBase;

          if (item.condition === null || (item.condition ?? 100) >= 100) {
            repairKitCount++;
            if (!repairKitUid && item.uid) repairKitUid = item.uid;
          } else {
            brokenRepairKits.push(item);
          }
        }
      }
    }

    linesGrouped.push(...lineStacks.toList(SHOP_LINES));
    hooksGrouped.push(...hookStacks.toList(SHOP_HOOKS));

    // Merge damaged repair kits and the stack of perfect repair kits into the gadgets list
    const gadgets = [...brokenRepairKits] as StackedItemType[];
    if (repairKitCount > 0) {
      const base = SHOP_GADGETS.find((i) => i.id === 'repair_kit');

      if (base) {
        gadgets.push({
          ...base,
          id: 'repair_kit',
          uid: repairKitUid,
          count: repairKitCount,
          condition: 100,
        } as IGearItemBase);
      }
    }

    const sortPrice = (a: IGearItemBase, b: IGearItemBase) =>
      (a.price ?? 0) - (b.price ?? 0);

    rods.sort((a, b) => {
      const orderA = a.rodCategory ? categoryOrder[a.rodCategory] : 99;
      const orderB = b.rodCategory ? categoryOrder[b.rodCategory] : 99;
      if (orderA !== orderB) return orderA - orderB;
      return sortPrice(a, b);
    });

    reels.sort(sortPrice);
    linesGrouped.sort(sortPrice);
    hooksGrouped.sort((a, b) => {
      const orderA = a.rigType ? rigOrder[a.rigType] : 99;
      const orderB = b.rigType ? rigOrder[b.rigType] : 99;
      if (orderA !== orderB) return orderA - orderB;
      return sortPrice(a, b);
    });

    const baits = Object.keys(BAITS)
      .filter((id) => {
        const isLure = id.startsWith('lure_');
        return (baitCounts[id] ?? 0) > 0 && (isSpinningRod ? isLure : !isLure);
      })
      .map((id) => ({ ...BAITS[id], id, count: baitCounts[id] ?? 0 }));

    const groundbaits = Object.keys(GROUNDBAITS)
      .filter((id) => (groundbaitCounts[id] ?? 0) > 0 || id === 'none')
      .map((id) => ({
        ...GROUNDBAITS[id as keyof typeof GROUNDBAITS],
        id,
        count: groundbaitCounts[id] ?? 0,
      }));

    return {
      rods,
      reels,
      lines: linesGrouped,
      hooks: hooksGrouped,
      gadgets,
      repairable,
      baits,
      groundbaits,
      isSpinningRod,
    };
  }, [player, baitCounts, groundbaitCounts]);

  return {
    t,
    isLoading: !player,
    player,
    activeBait,
    activeGroundbait,
    itemToDelete,
    setItemToDelete,
    repairModal,
    setRepairModal,
    handleEquip,
    confirmDelete,
    handleRepair,
    isRepairing: repairMutation.isPending,
    handleBack,
    getRodInstances: () => lists.rods,
    getReelInstances: () => lists.reels,
    getLineInstances: () => lists.lines,
    getHookInstances: () => lists.hooks,
    getGadgetInstances: () => lists.gadgets,
    getOwnedBaits: () => lists.baits,
    getOwnedGroundbaits: () => lists.groundbaits,
    getRepairableItems: () => lists.repairable,
    isSpinningRod: lists.isSpinningRod,
  };
}
