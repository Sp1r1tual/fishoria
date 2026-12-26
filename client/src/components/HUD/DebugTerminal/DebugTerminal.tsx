import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type SubmitEvent,
} from 'react';
import { useTranslation } from 'react-i18next';

import { LineIcon } from '@/components/UI/icons/LineIcon';
import { WeatherIcon } from '@/components/UI/WeatherIcon/WeatherIcon';

import { useDebugCommands, WEATHERS, type LogType } from './useDebugCommands';

import styles from './DebugTerminal.module.css';

interface IDebugTerminalProps {
  onClose: () => void;
  isVisible?: boolean;
}

interface ILogLine {
  id: number;
  text: string;
  type: LogType;
}

const MAX_LINES = 40;
const MAX_COMMANDS = 20;
/** The morning, the day, the evening and the night. */
const HOURS = [6, 12, 19, 23];
/** The key that opens the debug mode, in any layout. */
const TOGGLE_KEYS = ['`', 'ё', 'Ё'];

/** For moderators: see `selectIsModerator`. */
export function DebugTerminal({
  onClose,
  isVisible = true,
}: IDebugTerminalProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [lines, setLines] = useState<ILogLine[]>([]);
  /** The last one first, for the arrows; the index is -1 for a new line. */
  const [commands, setCommands] = useState<string[]>([]);
  const [commandIndex, setCommandIndex] = useState(-1);

  const nextId = useRef(0);
  const outputRef = useRef<HTMLDivElement>(null);

  const run = useDebugCommands({
    log: (text, type) => {
      const line = { id: nextId.current++, text, type };
      setLines((all) => [...all.slice(1 - MAX_LINES), line]);
    },
    onClear: () => setLines([]),
    onClose,
  });

  useEffect(() => {
    outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight });
  }, [lines, isOpen]);

  const handleSubmit = (e: SubmitEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    run(input);
    setCommands((all) => [input, ...all].slice(0, MAX_COMMANDS));
    setCommandIndex(-1);
    setInput('');
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (TOGGLE_KEYS.includes(e.key)) {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;

    e.preventDefault();
    const index = commandIndex + (e.key === 'ArrowUp' ? 1 : -1);
    if (index < -1 || index >= commands.length) return;
    setCommandIndex(index);
    setInput(commands[index] ?? '');
  };

  return (
    <section className={styles.terminal} hidden={!isVisible}>
      <button
        type="button"
        className={styles.header}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {t('debug.terminal')}
        <LineIcon size={16} className={styles.arrow}>
          <path d="m6 9 6 6 6-6" />
        </LineIcon>
      </button>

      {isOpen && (
        <div className={styles.body}>
          <div className={styles.shortcuts}>
            {WEATHERS.map((weather) => (
              <button
                key={weather}
                type="button"
                title={t(`weather.${weather}`)}
                aria-label={t(`weather.${weather}`)}
                onClick={() => run(`weather ${weather}`)}
              >
                <WeatherIcon weather={weather} />
              </button>
            ))}
            {HOURS.map((hour) => (
              <button
                key={hour}
                type="button"
                onClick={() => run(`time ${hour}`)}
              >
                {hour}:00
              </button>
            ))}
          </div>

          <div className={styles.output} ref={outputRef} role="log">
            {lines.length === 0 && t('debug.helpHint')}
            {lines.map(({ id, text, type }) => (
              <div key={id} className={styles[type]}>
                {text}
              </div>
            ))}
          </div>

          <form className={styles.line} onSubmit={handleSubmit}>
            <span aria-hidden="true">&gt;</span>
            <input
              name="debug-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              aria-label={t('debug.command')}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck="false"
              autoFocus
            />
            <button
              type="submit"
              disabled={!input.trim()}
              title={t('debug.run')}
              aria-label={t('debug.run')}
            >
              <LineIcon size={16}>
                <path d="M20 5v6a4 4 0 0 1-4 4H5" />
                <path d="m9 11-4 4 4 4" />
              </LineIcon>
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
