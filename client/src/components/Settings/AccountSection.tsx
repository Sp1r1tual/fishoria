import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLogout } from '@/hooks/core/useLogout';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';

import styles from './Settings.module.css';

export function AccountSection() {
  const { logout } = useLogout();
  const { t } = useTranslation();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const handleLogout = useCallback(() => {
    setIsLogoutModalOpen(true);
  }, []);

  const confirmLogout = useCallback(async () => {
    setIsLeaving(true);
    await logout();
  }, [logout]);

  const handleCancelLogout = useCallback(() => {
    if (isLeaving) return;
    setIsLogoutModalOpen(false);
  }, [isLeaving]);

  return (
    <>
      <section className={`panel ${styles.section}`}>
        <SectionHeader title={t('settings.account')} />
        {/* Red is for what cannot be undone: the button below. */}
        <WoodyButton
          variant="brown"
          onClick={handleLogout}
          label={t('settings.logoutButton')}
        />
      </section>

      <ConfirmChoiceModal
        isOpen={isLogoutModalOpen}
        title={t('settings.logoutConfirmTitle')}
        message={t('settings.logoutConfirmMessage')}
        confirmLabel={
          isLeaving ? t('common.processing') : t('settings.logoutButton')
        }
        isLoading={isLeaving}
        cancelLabel={t('nav.back')}
        onConfirm={confirmLogout}
        onCancel={handleCancelLogout}
        confirmButtonVariant="red"
      />
    </>
  );
}
