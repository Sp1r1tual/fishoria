import { LineIcon } from '../../icons/LineIcon';
import { CircleButton } from '../CircleButton/CircleButton';

interface IEditButtonProps {
  onClick: (e: React.MouseEvent) => void;
  className?: string;
  title?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const EditButton = ({
  onClick,
  className = '',
  title,
  size = 'sm',
}: IEditButtonProps) => {
  return (
    <CircleButton
      variant="brown"
      size={size}
      onClick={onClick}
      className={className}
      title={title}
      icon={
        <LineIcon size={14} strokeWidth={2.6}>
          <path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z" />
        </LineIcon>
      }
    />
  );
};
