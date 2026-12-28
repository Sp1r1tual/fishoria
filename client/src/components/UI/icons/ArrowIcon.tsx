import { LineIcon } from './LineIcon';

interface IArrowIconProps {
  className?: string;
}

/** To the left, as in "Back". */
export const ArrowIcon = ({ className }: IArrowIconProps) => (
  <LineIcon size="55%" strokeWidth={2.4} className={className}>
    <path d="M19 12H5m7 7-7-7 7-7" />
  </LineIcon>
);
