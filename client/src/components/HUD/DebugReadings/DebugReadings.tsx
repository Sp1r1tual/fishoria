import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';

import type { IBiteFactors, IDebugPlace } from '@/common/types';

import { ProgressBar } from '@/components/UI/ProgressBar/ProgressBar';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import { FISH_SPECIES } from '@/common/configs/game';

import {
  useDebugFps,
  useDebugNumbers,
  useDebugPlace,
} from './useDebugReadings';

import styles from './DebugReadings.module.css';

const FACTORS = [
  'depth',
  'bait',
  'time',
  'weather',
  'groundbait',
  'rig',
] as const satisfies (keyof IBiteFactors)[];

const METERS = [
  ['bite', '#38bdf8'],
  ['tension', '#fbbf24'],
  ['escape', '#f87171'],
  ['snag', '#c084fc'],
] as const;

interface ISceneProps {
  sceneRef: RefObject<LakeScene | null>;
}

/**
 * What the scene knows and the player does not. Only to look at. Each part
 * asks for its own data, so a jump of one number does not render the others.
 */
export function DebugReadings({ sceneRef }: ISceneProps) {
  const { t } = useTranslation();

  return (
    <section className={styles.readings} aria-label={t('debug.title')}>
      <Fps sceneRef={sceneRef} />
      <Numbers sceneRef={sceneRef} />
      <Place sceneRef={sceneRef} />
    </section>
  );
}

function Fps({ sceneRef }: ISceneProps) {
  return <span className={styles.fps}>{useDebugFps(sceneRef) ?? '–'} FPS</span>;
}

function Numbers({ sceneRef }: ISceneProps) {
  const { t } = useTranslation();
  const numbers = useDebugNumbers(sceneRef);
  if (!numbers) return null;
  const { phase, bait } = numbers;

  return (
    <>
      <b className={styles.phase}>{t(`debug.phases.${phase}`)}</b>
      <dl className={styles.meters}>
        {METERS.map(([name, color]) => (
          <div key={name} className={styles.meter}>
            <dt>{t(`debug.meters.${name}`)}</dt>
            <dd>
              <ProgressBar
                value={numbers[name]}
                max={100}
                color={color}
                className={styles.bar}
              />
              <span className={styles.value}>{numbers[name]}%</span>
            </dd>
          </div>
        ))}
        {bait && (
          <div className={styles.meter}>
            <dt>{t('debug.bait')}</dt>
            <dd>
              {t('debug.baitDepth', {
                depth: bait.depthM.toFixed(1),
                ground: bait.groundDepthM.toFixed(1),
              })}
            </dd>
          </div>
        )}
      </dl>
    </>
  );
}

function Place({ sceneRef }: ISceneProps) {
  const { t } = useTranslation();
  const place = useDebugPlace(sceneRef);
  if (!place) return <p className={styles.hint}>{t('debug.pointAtWater')}</p>;

  const biting = place.fish.filter(({ chance }) => chance > 0);
  const silent = place.fish.filter(({ chance }) => chance === 0);

  return (
    <>
      <p className={styles.place}>
        <b>{t('debug.here', { depth: place.depthM.toFixed(1) })}</b>
        <span>
          {t('debug.baitHere', { depth: place.baitDepthM.toFixed(1) })}
        </span>
      </p>

      {place.fish.length === 0 && (
        <p className={styles.silent}>{t('debug.noFish')}</p>
      )}
      {silent.length > 0 && (
        <p className={styles.silent}>
          {t('debug.silent', {
            fish: silent
              .map(({ speciesId }) => t(`fish.${speciesId}.name`))
              .join(', '),
          })}
        </p>
      )}
      {/* The likeliest first; those with no room for a whole row are hidden. */}
      <ul className={styles.fish}>
        {biting.map((fish) => (
          <FishRow key={fish.speciesId} {...fish} />
        ))}
      </ul>
    </>
  );
}

function FishRow({
  speciesId,
  chance,
  depthRange,
  factors,
}: IDebugPlace['fish'][number]) {
  const { t } = useTranslation();
  const changed = FACTORS.filter((name) => Math.abs(factors[name] - 1) > 0.005);

  return (
    <li>
      <img src={FISH_SPECIES[speciesId].imageUrl} alt="" />
      <span className={styles.name}>
        {t(`fish.${speciesId}.name`)}
        <small>
          {depthRange.min}–{depthRange.max} {t('units.m')}
        </small>
      </span>
      <b>{t('debug.perSecond', { chance: (chance * 100).toFixed(1) })}</b>
      <span className={styles.factors}>
        {changed.map((name) => (
          <span
            key={name}
            className={factors[name] > 1 ? styles.good : styles.bad}
          >
            {t(`debug.factors.${name}`)} ×{Number(factors[name].toFixed(2))}
          </span>
        ))}
      </span>
    </li>
  );
}
