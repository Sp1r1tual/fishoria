import { useQuery } from '@tanstack/react-query';

import { ClosureService } from '@/services/closure.service';

const CLOSURE_KEY = ['closure'] as const;

/** Asks again and again, while the page is in sight. */
export const useClosureQuery = (everyMs: number) =>
  useQuery({
    queryKey: CLOSURE_KEY,
    queryFn: ClosureService.getClosure,
    refetchInterval: everyMs,
    refetchOnWindowFocus: 'always',
    staleTime: 0,
    retry: false,
  });
