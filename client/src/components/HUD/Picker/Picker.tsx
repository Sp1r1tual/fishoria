import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { usePopover } from '@/hooks/ui/usePopover';

import { ItemIcon } from '@/components/UI/ItemIcon/ItemIcon';
import { HUDSlot } from '../HUDSlot/HUDSlot';

import styles from './Picker.module.css';

interface IPickerOption<T> {
  id: T;
  label: string;
  icon?: string;
}

interface IPickerProps<T> {
  label: string;
  icon?: string;
  emptyIcon?: string;
  badge?: React.ReactNode;
  options: readonly IPickerOption<T>[];
  activeId: T;
  onPick: (id: T) => void;
  size: 'items' | 'depth' | 'speed';
  disabled?: boolean;
  attention?: boolean;
}

export function Picker<T extends string | number>({
  label,
  icon,
  emptyIcon,
  badge,
  options,
  activeId,
  onPick,
  size,
  disabled = false,
  attention = false,
}: IPickerProps<T>) {
  const { t } = useTranslation();
  const { ref, isOpen, setIsOpen } = usePopover<HTMLDivElement>(!disabled);
  const activeRowRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    activeRowRef.current?.scrollIntoView({ block: 'center' });
    activeRowRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // The lake must not see it: there Space and the arrows are the tackle.
    e.stopPropagation();
    const rows = [...e.currentTarget.querySelectorAll('button')];
    const index = rows.findIndex((row) => row === document.activeElement);
    const next = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: rows.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    rows[Math.max(0, Math.min(rows.length - 1, next))]?.focus();
  };

  return (
    <div className={styles['picker-container']} ref={ref}>
      <HUDSlot
        label={label}
        isExpanded={isOpen}
        disabled={disabled}
        attention={attention}
        onClick={() => setIsOpen(!isOpen)}
        badge={badge}
      >
        <ItemIcon
          icon={icon ?? emptyIcon}
          className={`${styles['picker__slot-icon']} ${
            icon ? '' : styles['picker__slot-icon--empty']
          }`}
        />
      </HUDSlot>

      {isOpen && (
        <div
          className={`${styles['picker__dropdown']} ${styles[`picker__dropdown--${size}`] ?? ''}`}
        >
          <div className={styles['picker__label']}>{label}</div>
          <div className={styles['picker__wheel']} onKeyDown={handleKeyDown}>
            {options.map((option) => {
              const isActive = option.id === activeId;
              return (
                <button
                  key={option.id}
                  ref={isActive ? activeRowRef : undefined}
                  type="button"
                  aria-pressed={isActive}
                  className={[
                    styles['picker__step'],
                    option.icon ? styles['picker__step--item'] : '',
                    isActive ? styles['picker__step--active'] : '',
                  ].join(' ')}
                  onClick={() => {
                    onPick(option.id);
                    setIsOpen(false);
                    // The row goes away, and the focus must not go with it.
                    ref.current?.querySelector('button')?.focus();
                  }}
                >
                  <ItemIcon
                    icon={option.icon}
                    className={styles['picker__icon']}
                  />
                  <span>{option.label}</span>
                </button>
              );
            })}
            {options.length === 0 && (
              <div className={styles['picker__empty']}>{t('hud.empty')}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
