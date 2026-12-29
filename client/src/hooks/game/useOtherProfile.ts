import { useState } from 'react';

import type { IPublicPlayerProfile } from '@/common/types';

import { usePlayerQuery } from '@/queries/player.queries';
import { PlayerService } from '@/services/player.service';

interface IOpenProfile {
  userId: string;
  player: IPublicPlayerProfile | null;
  isError?: boolean;
}

/** The profile of any player for `ProfileModal`, which it gives props to. */
export function useOtherProfile() {
  const { data: own } = usePlayerQuery();
  const [profile, setProfile] = useState<IOpenProfile | null>(null);

  const openProfile = async (id: string) => {
    if (own && id === own.user.id) {
      setProfile({ userId: id, player: own });
      return;
    }
    setProfile({ userId: id, player: null });
    // Closed, or another one is open by now: the answer is late.
    const finish = (result: Partial<IOpenProfile>) =>
      setProfile((now) => (now?.userId === id ? { ...now, ...result } : now));
    try {
      finish({ player: await PlayerService.getOtherProfile(id) });
    } catch {
      finish({ isError: true });
    }
  };

  return {
    openProfile,
    profileModal: {
      isOpen: !!profile,
      onClose: () => setProfile(null),
      player: profile?.player ?? null,
      isError: profile?.isError,
    },
  };
}
