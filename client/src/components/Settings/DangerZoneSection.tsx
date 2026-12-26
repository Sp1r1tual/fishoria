import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';

import { useResetProfileMutation } from '@/queries/player.queries';

import styles from './Settings.module.css';

export function DangerZoneSection() {
  const { t } = useTranslation();
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const { mutateAsync: resetProfile, isPending } = useResetProfileMutation();

  const handleResetProgress = useCallback(() => {
    setIsResetModalOpen(true);
  }, []);

  const confirmReset = useCallback(async () => {
    try {
      await resetProfile();
      localStorage.removeItem('fishoria_settings');
      localStorage.removeItem('fishing_session_data');
      localStorage.removeItem('fishoria_read_news_ids');
      window.location.reload();
    } catch (error) {
      console.error('Reset failed:', error);
      setIsResetModalOpen(false);
    }
  }, [resetProfile]);

  const handleCancelReset = useCallback(() => {
    if (isPending) return;
    setIsResetModalOpen(false);
  }, [isPending]);

  return (
    <>
      <section className={`panel ${styles.section} ${styles.stretched}`}>
        <SectionHeader title={t('settings.dangerZone')} isDanger />
        <div className={styles.centered}>
          <p className={styles.warning}>{t('settings.resetWarning')}</p>
          <WoodyButton
            variant="red"
            disabled={isPending}
            onClick={handleResetProgress}
            label={
              isPending ? t('common.processing') : t('settings.resetButton')
            }
          />
        </div>
      </section>

      <ConfirmChoiceModal
        isOpen={isResetModalOpen}
        title={t('settings.dangerZone')}
        message={t('settings.resetConfirm')}
        confirmLabel={
          isPending ? t('common.processing') : t('settings.resetButton')
        }
        cancelLabel={t('nav.back')}
        onConfirm={confirmReset}
        onCancel={handleCancelReset}
        isLoading={isPending}
        confirmButtonVariant="red"
      />
    </>
  );
}
