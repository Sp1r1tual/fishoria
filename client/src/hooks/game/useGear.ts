import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';

import type { GearTypeType, IGearItemBase, IGearAction } from '@/common/types';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { useAppSelector, useAppDispatch } from '@/hooks/core/useAppStore';
import { PLAYER_KEYS, usePlayerQuery } from '@/queries/player.queries';
import {
  useEquipMutation,
  useRepairMutation,
  useDeleteMutation,
} from '@/queries/inventory.queries';
import { getEquips } from '@/common/utils/gear.util';
import { sortOwnedGear } from '@/common/utils/gear-lists.util';
import { addToast } from '@/store/slices/uiSlice';

import { InventoryService } from '@/services/inventory.service';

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
          queryClient.invalidateQueries({ queryKey: PLAYER_KEYS.profile() });
        });
        flushedRef.current = true;
      }
    };
  }, [queryClient]);

  const { t } = useTranslation();

  const equipMutation = useEquipMutation();
  const repairMutation = useRepairMutation();
  const deleteMutation = useDeleteMutation();

  const [itemToDelete, setItemToDelete] = useState<IGearItemBase | null>(null);

  const [repairModal, setRepairModal] = useState<IRepairModal>({
    isOpen: false,
    kitUid: null,
  });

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
    (type: GearTypeType, { id }: IGearItemBase, uid: string | null = null) => {
      if (phase !== 'idle') return;
      playClick();
      if (player) equip(getEquips(player, type, id, uid));
    },
    [player, phase, equip, playClick],
  );

  const confirmDelete = useCallback(async () => {
    const uid = itemToDelete?.uid;
    if (!uid || phase !== 'idle') return;
    setItemToDelete(null);

    // The choices made here go first: later they would name an item that is
    // gone, and the server would reject them all.
    const equips = Object.values(bufferedEquips);
    setBufferedEquips({});
    bufferedRef.current = {};
    try {
      if (equips.length > 0) await equipMutation.mutateAsync({ equips });
      await deleteMutation.mutateAsync({ uid });
    } catch (error) {
      console.error('Failed to delete', error);
    }
  }, [phase, itemToDelete, bufferedEquips, equipMutation, deleteMutation]);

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

  const lists = useMemo(() => player && sortOwnedGear(player), [player]);

  return {
    player,
    lists,
    itemToDelete,
    setItemToDelete,
    repairModal,
    setRepairModal,
    handleEquip,
    confirmDelete,
    handleRepair,
    isRepairing: repairMutation.isPending,
    handleBack,
  };
}
