import { useEffect, useRef } from 'react';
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
  /** Name of the button and heading of the list. */
  label: string;
  /** Picture or emoji on the button. */
  icon?: string;
  /** Shown pale while there is no `icon`: what the slot is for. */
  emptyIcon?: string;
  badge?: React.ReactNode;
  options: readonly IPickerOption<T>[];
  activeId: T;
  onPick: (id: T) => void;
  /** Width of the list. */
  size: 'items' | 'depth' | 'speed';
  disabled?: boolean;
  attention?: boolean;
}

/** A round button of the bottom bar with a list above it. */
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

  // The list of depths is long: it opens at the chosen one.
  useEffect(() => {
    if (!isOpen) return;
    activeRowRef.current?.scrollIntoView({ block: 'center' });
    activeRowRef.current?.focus({ preventScroll: true });
  }, [isOpen]);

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
          <div className={styles['picker__wheel']}>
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
