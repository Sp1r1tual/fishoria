import { ChevronIcon } from '../../icons/ChevronIcon';

import styles from './ExpandButton.module.css';

interface ExpandButtonProps {
  isExpanded: boolean;
}

export const ExpandButton = ({ isExpanded }: ExpandButtonProps) => (
  <span className={`${styles.expand} ${isExpanded ? styles.expanded : ''}`}>
    <ChevronIcon />
  </span>
);
