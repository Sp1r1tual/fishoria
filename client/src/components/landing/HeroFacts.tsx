import { useTranslation } from 'react-i18next';

import { FISH_SPECIES, LAKES } from '@/common/configs/game';

import styles from './HeroFacts.module.css';

const FACTS = [
  { id: 'waters', count: LAKES.length },
  { id: 'species', count: Object.keys(FISH_SPECIES).length },
  { id: 'styles', count: 3 },
] as const;

export const HeroFacts = () => {
  const { t } = useTranslation();

  return (
    <ul className={styles.facts}>
      {FACTS.map(({ id, count }) => (
        <li key={id}>
          <b>{count}</b>
          {t(`landing.facts.${id}`, { count })}
        </li>
      ))}
    </ul>
  );
};
