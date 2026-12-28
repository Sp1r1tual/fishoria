import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** To the page before; `fallback` is for one that was opened by a link. */
export function useGoBack(fallback = '/') {
  const navigate = useNavigate();
  const { key } = useLocation();

  return useCallback(() => {
    if (key === 'default') navigate(fallback, { replace: true });
    else navigate(-1);
  }, [navigate, key, fallback]);
}
