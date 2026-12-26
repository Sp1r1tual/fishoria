import { useTranslation } from 'react-i18next';

import { InfoIcon } from '../../icons/InfoIcon';
import { CircleButton } from '../CircleButton/CircleButton';

interface InfoButtonProps {
  onClick: () => void;
}

/** Opens an explanation of the page it stands on. */
export const InfoButton = ({ onClick }: InfoButtonProps) => {
  const { t } = useTranslation();

  return (
    <CircleButton
      variant="brown"
      size="md"
      icon={<InfoIcon />}
      title={t('common.howItWorks')}
      onClick={onClick}
    />
  );
};
