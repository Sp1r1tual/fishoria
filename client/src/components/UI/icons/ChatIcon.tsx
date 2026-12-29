import { LineIcon } from './LineIcon';

export const ChatIcon = ({ size = 19 }: { size?: number }) => (
  <LineIcon size={size} strokeWidth={2.4}>
    <path d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12z" />
  </LineIcon>
);
