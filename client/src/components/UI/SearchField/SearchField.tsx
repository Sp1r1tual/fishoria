import type { InputHTMLAttributes } from 'react';

import { SearchIcon } from '../icons/SearchIcon';

import styles from './SearchField.module.css';

interface ISearchFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export const SearchField = ({
  label,
  className = '',
  ...props
}: ISearchFieldProps) => (
  <label className={`${styles.search} ${className}`}>
    <SearchIcon />
    <input
      type="search"
      placeholder={label}
      aria-label={label}
      autoComplete="off"
      enterKeyHint="search"
      {...props}
    />
  </label>
);
