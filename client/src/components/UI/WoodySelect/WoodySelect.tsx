import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

import styles from './WoodySelect.module.css';

interface WoodySelectOption {
  value: string;
  label: string;
}

interface WoodySelectProps {
  id?: string;
  value: string;
  options: WoodySelectOption[];
  onChange: (value: string) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Id of the visible label element. */
  ariaLabelledBy?: string;
}

export function WoodySelect({
  id,
  value,
  options,
  onChange,
  className = '',
  size = 'md',
  ariaLabelledBy,
}: WoodySelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const selectedOption = options[selectedIndex];

  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
      if (
        isOpen &&
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('pointerdown', handleClickOutside);
    return () =>
      document.removeEventListener('pointerdown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    document
      .getElementById(`${listId}-opt-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeIndex, listId]);

  const open = () => {
    setActiveIndex(selectedIndex);
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const choose = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
    close();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;

    if (!isOpen) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        open();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        e.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setActiveIndex(last);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(activeIndex);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case 'Tab':
        setIsOpen(false);
        break;
    }
  };

  const optionId = (index: number) => `${listId}-opt-${index}`;

  return (
    <div
      ref={containerRef}
      className={`${styles['woody-select']} ${className} ${styles[`woody-select--${size}`] || ''}`}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-labelledby={ariaLabelledBy}
        aria-activedescendant={
          isOpen && activeIndex >= 0 ? optionId(activeIndex) : undefined
        }
        className={`${styles['woody-select__trigger']} ${isOpen ? styles['woody-select__trigger--open'] : ''}`}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        onKeyDown={handleKeyDown}
      >
        <span className={styles['woody-select__value']}>
          {selectedOption?.label}
        </span>
        <span className={styles['woody-select__arrow']} aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </button>

      <div
        className={`${styles['woody-select__dropdown']} ${isOpen ? styles['woody-select__dropdown--visible'] : ''}`}
      >
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={ariaLabelledBy}
          className={styles['woody-select__dropdown-inner']}
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={optionId(index)}
              role="option"
              aria-selected={option.value === value}
              className={`${styles['woody-select__option']} ${
                option.value === value
                  ? styles['woody-select__option--selected']
                  : ''
              } ${index === activeIndex && isOpen ? styles['woody-select__option--active'] : ''}`}
              onPointerEnter={() => setActiveIndex(index)}
              onClick={() => choose(index)}
            >
              {option.label}
              {option.value === value && (
                <span
                  className={styles['woody-select__check']}
                  aria-hidden="true"
                >
                  ✓
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
