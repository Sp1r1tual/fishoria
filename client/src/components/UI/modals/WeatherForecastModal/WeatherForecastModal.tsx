import { useTranslation } from 'react-i18next';

import { Modal } from '../Modal/Modal';
import { WeatherForecast } from './WeatherForecast';

interface IWeatherForecastModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function WeatherForecastModal({
  isOpen,
  onClose,
}: IWeatherForecastModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('weather.forecastModalTitle')}
      maxWidth="700px"
      showCloseButton
    >
      <WeatherForecast />
    </Modal>
  );
}
