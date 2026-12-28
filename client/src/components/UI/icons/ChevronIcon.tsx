import { LineIcon } from './LineIcon';

const TURNS = { down: 0, left: 90, up: 180, right: -90 };

interface IChevronIconProps {
  to?: keyof typeof TURNS;
}

export const ChevronIcon = ({ to = 'down' }: IChevronIconProps) => (
  <LineIcon size="60%" strokeWidth={3}>
    <path d="M6 9.5l6 6 6-6" transform={`rotate(${TURNS[to]} 12 12)`} />
  </LineIcon>
);
