import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useGoBack } from '@/hooks/ui/useGoBack';

import { CabinBackdrop } from '../UI/Cabin/Cabin';
import { CategoryTabs } from '../UI/CategoryTabs/CategoryTabs';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { FishPage } from './FishPage';
import { PhotoIndex } from './PhotoIndex';

import { usePlayerQuery } from '@/queries/player.queries';

import { FISH_SPECIES, LAKES } from '@/common/configs/game';
import { parseStat } from '@/common/utils/lake-stats.util';

import guideIcon from '@/assets/ui/guide.webp';

import styles from './Guide.module.css';

const ALL = 'all';

const getFishOf = (lakeId: string) => {
  const residents = LAKES.find(({ id }) => id === lakeId)?.fishSpawns.species;
  return Object.values(FISH_SPECIES).filter(
    ({ id }) =>
      lakeId === ALL || residents?.some(({ speciesId }) => speciesId === id),
  );
};

export function Guide() {
  const goBack = useGoBack('/help');
  const { t } = useTranslation();
  const playClick = useClickSound();
  const { data: player } = usePlayerQuery();
  const [lakeId, setLakeId] = useState(ALL);
  const [fishId, setFishId] = useState<string | null>(null);

  const fishList = getFishOf(lakeId);
  const index = Math.max(
    0,
    fishList.findIndex(({ id }) => id === fishId),
  );
  const fish = fishList[index];

  const records: Record<string, number> = {};
  for (const lake of player?.lakeStats ?? []) {
    for (const [id, weight] of Object.entries(parseStat(lake.records))) {
      records[id] = Math.max(records[id] ?? 0, weight);
    }
  }

  const turnPage = (step: number) => {
    const next = (index + step + fishList.length) % fishList.length;
    setFishId(fishList[next].id);
  };

  return (
    <ScreenContainer
      title={t('guide.title')}
      titleIcon={guideIcon}
      onBack={goBack}
      width="lg"
      backdrop={<CabinBackdrop hasFloor={false} />}
    >
      <div className={styles.content}>
        <CategoryTabs
          tabs={[
            { id: ALL, label: t('guide.allLakes') },
            ...LAKES.map(({ id }) => ({ id, label: t(`lakes.${id}.name`) })),
          ]}
          activeTab={lakeId}
          onChange={setLakeId}
        />
        {/* Not inside the tabs: the book lies still, and only its pages change. */}
        <div className={styles.album}>
          <div className={styles.pages}>
            <PhotoIndex
              key={lakeId}
              lake={LAKES.find(({ id }) => id === lakeId)}
              fishList={fishList}
              chosenId={fish.id}
              records={records}
              onChoose={(id) => {
                playClick();
                setFishId(id);
              }}
            />
            <FishPage
              fish={fish}
              record={records[fish.id]}
              number={index + 1}
              total={fishList.length}
              onTurn={turnPage}
            />
          </div>
        </div>
      </div>
    </ScreenContainer>
  );
}
