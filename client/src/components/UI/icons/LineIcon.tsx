import type { ReactNode } from 'react';

interface ILineIconProps {
  /** Without it the size comes from the styles. */
  size?: string | number;
  strokeWidth?: number;
  className?: string;
  children: ReactNode;
}

/** What all the drawn icons have in common: lines of the colour of the text. */
export const LineIcon = ({
  size,
  strokeWidth = 2,
  className,
  children,
}: ILineIconProps) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);
