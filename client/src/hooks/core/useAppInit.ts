import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { usePlayerQuery } from '@/queries/player.queries';
import { setGameAssetsLoaded } from '@/store/slices/uiSlice';

export function useAppInit() {
  const dispatch = useAppDispatch();
  const gameAssetsLoaded = useAppSelector((state) => state.ui.gameAssetsLoaded);

  // A server outage is handled by the query client (server-unavailable page).
  const { isLoading: isProfileLoading, isError, refetch } = usePlayerQuery();

  const setLoaded = () => dispatch(setGameAssetsLoaded(true));

  return {
    isInitializing: !gameAssetsLoaded || isProfileLoading,
    isError,
    refetch,
    setLoaded,
  };
}
