import { useEffect, useRef } from 'react';

import type { IFishCatch, ICatchEventPayload } from '@/common/types';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { getChatSocket } from '@/services/socket.service';

import { CatchPopup } from '@/components/CatchPopup/CatchPopup';

import { LakeScene } from '@/game/engine/scenes/LakeScene';

interface ICatchSyncProps {
  sceneRef: React.RefObject<LakeScene | null>;
}

export function CatchSync({ sceneRef }: ICatchSyncProps) {
  const lastCatch = useAppSelector((s) => s.game.lastCatch);
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  // The player is among the others at the lake: the server knows the lake.
  const isJoined = useAppSelector((s) => s.online.roomState !== null);
  const isJoinedRef = useRef(isJoined);
  const emittedRef = useRef<string | null>(null);
  const waitingRef = useRef<ICatchEventPayload | null>(null);

  useEffect(() => {
    isJoinedRef.current = isJoined;
    if (!isJoined || !waitingRef.current) return;
    getChatSocket().emit('chat:catch_event', waitingRef.current);
    waitingRef.current = null;
  }, [isJoined]);

  useEffect(() => {
    if (!lastCatch || lastCatch.type !== 'fish' || !onlineMode) return;

    const fish = lastCatch as IFishCatch;
    const catchId = `${fish.species.id}_${fish.weight}_${fish.lakeId}`;

    if (emittedRef.current === catchId) return;
    emittedRef.current = catchId;

    const payload: ICatchEventPayload = {
      fishId: fish.species.id,
      speciesName: fish.species.name,
      weight: fish.weight,
      lakeId: fish.lakeId,
      lakeName: fish.lakeName,
      method: fish.method,
    };

    if (isJoinedRef.current) {
      getChatSocket().emit('chat:catch_event', payload);
    } else if (payload.weight > (waitingRef.current?.weight ?? 0)) {
      // One, the biggest: the server takes no more at a time.
      waitingRef.current = payload;
    }
  }, [lastCatch, onlineMode]);

  if (!lastCatch) return null;

  return <CatchPopup result={lastCatch} sceneRef={sceneRef} />;
}
