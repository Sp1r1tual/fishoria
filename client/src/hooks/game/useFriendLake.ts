import { useNavigate } from 'react-router';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { useFriendsOnline } from '@/queries/friends.queries';
import { usePlayerQuery } from '@/queries/player.queries';
import { setCurrentLake } from '@/store/slices/gameSlice';
import {
  closeConversation,
  closeProfileModal,
  navigateTo,
  selectIsAtLake,
} from '@/store/slices/uiSlice';

import { LAKES } from '@/common/configs/game';
import { isLakeUnlocked } from '@/common/utils/lake.util';

/** The way to the lake where a friend fishes now. */
export function useFriendLake() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const online = useFriendsOnline();
  const { data: player } = usePlayerQuery();
  // Leaving a lake is a matter of its own: the line may be in the water.
  const isAtLake = useAppSelector(selectIsAtLake);

  const getLake = (friendId: string) => {
    const lake = LAKES.find(({ id }) => id === online?.[friendId]);
    if (!lake || !player || isAtLake) return undefined;
    return { ...lake, isLocked: !isLakeUnlocked(player, lake) };
  };

  const goTo = (lakeId: string) => {
    dispatch(closeConversation());
    dispatch(closeProfileModal());
    dispatch(setCurrentLake(lakeId));
    dispatch(navigateTo('game'));
    void navigate('/');
  };

  return { getLake, goTo };
}
