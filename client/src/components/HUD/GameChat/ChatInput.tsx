import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { LineIcon } from '@/components/UI/icons/LineIcon';

import { useIOSInputFix } from '@/hooks/ui/useIOSInputFix';

import styles from './GameChat.module.css';

/** The same limit as on the server. */
const MAX_LENGTH = 100;
/** From here on the player sees how much is left. */
const COUNT_FROM = 80;

interface IChatInputProps {
  isConnected: boolean;
  /** Whether the message has been taken. */
  onSend: (text: string) => Promise<boolean>;
}

export function ChatInput({ isConnected, onSend }: IChatInputProps) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isRefused, setIsRefused] = useState(false);
  const { inputProps } = useIOSInputFix();

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    const text = value.trim();
    if (!text || isSending) return;

    setIsSending(true);
    const isSent = await onSend(text);
    setIsSending(false);
    setIsRefused(!isSent);
    // The text stays when it was not sent, or when the next one is begun.
    if (isSent) setValue((now) => (now.trim() === text ? '' : now));
  };

  return (
    <>
      {isRefused && (
        <p className={styles.refused} role="alert">
          {t('hud.chat.not_sent')}
        </p>
      )}
      <form className={styles.form} onSubmit={handleSubmit}>
        <input
          type="text"
          name="chat-message"
          placeholder={t(
            isConnected ? 'hud.chat.placeholder' : 'hud.chat.no_connection',
          )}
          aria-label={t('hud.chat.placeholder')}
          autoComplete="off"
          enterKeyHint="send"
          maxLength={MAX_LENGTH}
          disabled={!isConnected}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setIsRefused(false);
          }}
          {...inputProps}
        />
        {value.length >= COUNT_FROM && (
          <span className={styles.left}>{MAX_LENGTH - value.length}</span>
        )}
        <button
          type="submit"
          disabled={!isConnected || isSending || !value.trim()}
          aria-label={t('hud.chat.actions.send')}
          title={t('hud.chat.actions.send')}
        >
          <LineIcon size={18} strokeWidth={2.2}>
            <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />
          </LineIcon>
        </button>
      </form>
    </>
  );
}
