import type { ReactNode } from 'react';

import styles from './StatCells.module.css';

interface IStatCellsProps {
  cells: { label: string; value: ReactNode }[];
  className?: string;
}

export const StatCells = ({ cells, className = '' }: IStatCellsProps) => (
  <ul className={`${styles.cells} ${className}`}>
    {cells.map(({ label, value }) => (
      <li key={label} className="panel-inset">
        <strong>{value}</strong>
        {label}
      </li>
    ))}
  </ul>
);
