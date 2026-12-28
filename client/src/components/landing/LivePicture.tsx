import { useRef, type ReactNode } from 'react';

import type { ILakeConfig } from '@/common/types';

import { useLakeView } from '@/hooks/ui/useLakeView';

import styles from './LivePicture.module.css';

interface LivePictureProps {
  lake: ILakeConfig;
  hour: number;
  maxWidth?: number;
  className: string;
  /** The still picture: it is shown first, and always on a weak device. */
  children: ReactNode;
}

/** A picture of a lake that comes alive: see `useLakeView`. */
export const LivePicture = ({
  lake,
  hour,
  maxWidth,
  className,
  children,
}: LivePictureProps) => {
  const placeRef = useRef<HTMLDivElement>(null);
  useLakeView(placeRef, { lake, hour, maxWidth, className: styles.live });

  return (
    <div ref={placeRef} className={className}>
      {children}
    </div>
  );
};
