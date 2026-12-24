import { useTranslation } from 'react-i18next';

import { FEATURES } from './Features.config';

import styles from './Features.module.css';

export const Features = () => {
  const { t } = useTranslation();

  return (
    <ul className={styles.features}>
      {FEATURES.map(({ id, icon }) => (
        <li key={id} className={styles.card}>
          <img src={icon} alt="" className={styles.icon} />
          <div>
            <h3 className={styles.title}>{t(`welcome.${id}_title`)}</h3>
            <p className={styles.text}>{t(`welcome.${id}_desc`)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
};
