import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useIOSInputFix } from '@/hooks/ui/useIOSInputFix';

import styles from './GameChat.module.css';

/** The same limit as on the server. */
const MAX_LENGTH = 100;

interface ChatInputProps {
  onSendMessage: (text: string) => void;
}

export const ChatInput = ({ onSendMessage }: ChatInputProps) => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState('');
  const { inputProps } = useIOSInputFix();

  const handleSubmit = useCallback(
    (e: React.SyntheticEvent) => {
      e.preventDefault();
      const val = inputValue.trim();
      if (!val) return;

      onSendMessage(val);
      setInputValue('');
    },
    [inputValue, onSendMessage],
  );

  return (
    <form className={styles.chat__input_wrapper} onSubmit={handleSubmit}>
      <input
        type="text"
        className={styles.chat__input}
        placeholder={t('hud.chat.placeholder')}
        aria-label={t('hud.chat.tabs.messages')}
        maxLength={MAX_LENGTH}
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        {...inputProps}
      />
      <span
        className={`${styles.chat__counter} ${
          inputValue.length >= MAX_LENGTH - 10
            ? styles['chat__counter--warning']
            : ''
        }`}
      >
        {inputValue.length}/{MAX_LENGTH}
      </span>
      <button
        type="submit"
        className={styles.chat__send_btn}
        disabled={!inputValue.trim()}
        aria-label={t('hud.chat.actions.send')}
        title={t('hud.chat.actions.send')}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          stroke="currentColor"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      </button>
    </form>
  );
};
