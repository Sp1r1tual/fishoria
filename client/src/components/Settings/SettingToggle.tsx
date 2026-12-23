import { useClickSound } from '@/hooks/audio/useSoundEffect';

import styles from './Settings.module.css';

interface ISettingToggleProps {
  id: string;
  label: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
}

/** A row with a name and a checkbox: a click on either of them switches it. */
export function SettingToggle({
  id,
  label,
  isChecked,
  onChange,
}: ISettingToggleProps) {
  const playClick = useClickSound();

  return (
    <label htmlFor={id} className={styles['settings__toggle-row']}>
      <span className={styles['settings__label']}>{label}</span>
      <input
        id={id}
        name={id}
        type="checkbox"
        checked={isChecked}
        onChange={(e) => {
          playClick();
          onChange(e.target.checked);
        }}
        className={styles['settings__toggle']}
      />
    </label>
  );
}
