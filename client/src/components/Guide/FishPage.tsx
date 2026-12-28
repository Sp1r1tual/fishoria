import type { ReactNode, TouchEvent } from 'react';
import { useTranslation } from 'react-i18next';

import type { IFishSpeciesConfig, IRetrieveStyle } from '@/common/types';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useSwipe } from '@/hooks/ui/useSwipe';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ChevronIcon } from '../UI/icons/ChevronIcon';
import { Medal } from '../UI/Medal/Medal';

import { BAITS, GROUNDBAITS, LAKES, SHOP_HOOKS } from '@/common/configs/game';
import { getBaitName } from '@/common/utils/bait.util';
import { formatWeight, getMedal } from '@/common/utils/fish.utils';

import styles from './Guide.module.css';

const getBaitIcon = (id: string) =>
  BAITS[id]?.icon ?? SHOP_HOOKS.find((hook) => hook.id === id)?.icon;

interface IFactProps {
  label: string;
  children: ReactNode;
}

const Fact = ({ label, children }: IFactProps) => (
  <div className={styles.fact}>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);

const Thing = ({ icon, name }: { icon?: string; name: string }) => (
  <span className={styles.thing}>
    {icon && <img src={icon} alt="" />}
    {name}
  </span>
);

interface IFishPageProps {
  fish: IFishSpeciesConfig;
  record?: number;
  number: number;
  total: number;
  onTurn: (step: number) => void;
}

export function FishPage({
  fish,
  record,
  number,
  total,
  onTurn,
}: IFishPageProps) {
  const { t } = useTranslation();
  const playClick = useClickSound();
  const swipe = useSwipe((direction) => {
    playClick();
    onTurn(direction === 'left' ? 1 : -1);
  });
  // The tabs around turn the lakes with the same gesture.
  const own =
    (handler: (e: TouchEvent) => void) =>
    (e: TouchEvent): void => {
      e.stopPropagation();
      handler(e);
    };

  const lakes = LAKES.filter(({ fishSpawns }) =>
    fishSpawns.species?.some(({ speciesId }) => speciesId === fish.id),
  );
  const medal = record ? getMedal(fish.id, record) : undefined;
  const mix = GROUNDBAITS[fish.preferredGroundbait];

  const describeRetrieve = ({ rhythm, speed, share = 1 }: IRetrieveStyle) => {
    const text = `${t(`guide.rhythms.${rhythm}`)}, ${t(`guide.speeds.${speed}`)}`;
    return share < 1 ? t('guide.sometimes', { text }) : text;
  };

  return (
    <article
      className={`${styles.page} ${styles.page_fish}`}
      onTouchStart={own(swipe.onTouchStart)}
      onTouchEnd={own(swipe.onTouchEnd)}
    >
      <div className={styles.leaf}>
        <div key={fish.id} className={`${styles.sheet} fade-in`}>
          <div className={styles.print}>
            <img src={fish.imageUrl} alt="" draggable={false} />
          </div>

          <header className={styles.heading}>
            <h3>{t(`fish.${fish.id}.name`)}</h3>
            <p>
              {fish.weightRange.min}–{fish.weightRange.max} {t('units.kg')}
            </p>
          </header>

          <p className={`${styles.record} ${record ? '' : styles.record_none}`}>
            {record ? (
              <>
                {t('guide.record', { weight: formatWeight(record) })}
                {medal && <Medal medal={medal} className={styles.medal} />}
              </>
            ) : (
              t('statistics.notCaught')
            )}
          </p>

          <p className={styles.description}>
            {t(`fish.${fish.id}.description`)}
          </p>

          <dl className={styles.facts}>
            <Fact label={t('guide.habitats')}>
              {lakes.map(({ id }) => t(`lakes.${id}.name`)).join(', ') ||
                t('guide.any')}
            </Fact>
            <Fact label={t('guide.favoredBaits')}>
              {fish.preferredBaits.length > 0
                ? fish.preferredBaits.map((id) => (
                    <Thing
                      key={id}
                      icon={getBaitIcon(id)}
                      name={getBaitName(t, id)}
                    />
                  ))
                : t('guide.any')}
            </Fact>
            <Fact label={t('guide.favoredMix')}>
              {mix ? (
                <Thing
                  icon={mix.icon}
                  name={t(`groundbaits.${fish.preferredGroundbait}.name`)}
                />
              ) : (
                t('guide.noPreference')
              )}
            </Fact>
            <Fact label={t('guide.fight')}>
              {t(`guide.fights.${fish.fightStyle}`)}
            </Fact>
            {fish.retrieves && (
              <Fact label={t('guide.retrieve')}>
                {fish.retrieves.map((style) => (
                  <span
                    key={`${style.rhythm}-${style.speed}`}
                    className={styles.line}
                  >
                    {describeRetrieve(style)}
                  </span>
                ))}
              </Fact>
            )}
          </dl>
        </div>

        <nav className={styles.turning}>
          <WoodyButton
            variant="brown"
            size="sm"
            aria-label={t('guide.previous')}
            onClick={() => onTurn(-1)}
          >
            <ChevronIcon />
          </WoodyButton>
          <span>
            {number} / {total}
          </span>
          <WoodyButton
            variant="brown"
            size="sm"
            aria-label={t('guide.next')}
            onClick={() => onTurn(1)}
          >
            <ChevronIcon />
          </WoodyButton>
        </nav>
      </div>
    </article>
  );
}
