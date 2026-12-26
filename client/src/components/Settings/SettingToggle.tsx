import { useClickSound } from '@/hooks/audio/useSoundEffect';

import styles from './Settings.module.css';

interface ISettingToggleProps {
  id: string;
  label: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  /** Next to the switch: how loud it is now. */
  value?: string;
}

/** A row with a name and a switch: a click on either of them switches it. */
export function SettingToggle({
  id,
  label,
  isChecked,
  onChange,
  value,
}: ISettingToggleProps) {
  const playClick = useClickSound();

  return (
    <label htmlFor={id} className={styles.toggle}>
      <span className={styles.label}>{label}</span>
      {value && (
        <span className={styles.value} aria-hidden="true">
          {value}
        </span>
      )}
      <input
        id={id}
        name={id}
        type="checkbox"
        role="switch"
        checked={isChecked}
        onChange={(e) => {
          playClick();
          onChange(e.target.checked);
        }}
        className={styles.switch}
      />
    </label>
  );
}
