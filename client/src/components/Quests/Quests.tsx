import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useGoBack } from '@/hooks/ui/useGoBack';

import type { IPlayerQuest } from '@/common/types/player.types';

import { CabinBackdrop, CabinWall } from '../UI/Cabin/Cabin';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ErrorView } from '../UI/ErrorView/ErrorView';
import { ProgressSummary } from '../UI/ProgressSummary/ProgressSummary';
import { BoardMessage, QuestBoard, Sheets } from './QuestBoard';
import { QuestsSkeleton } from './QuestsSkeleton';
import { QuestItem } from './QuestsItem';

import { useQuests } from '@/queries/quest.queries';

import questsIcon from '@/assets/ui/quests.webp';

import styles from './Quests.module.css';

const isReady = (pq: IPlayerQuest) => pq.isCompleted && !pq.isClaimed;

export function Quests() {
  const goBack = useGoBack();
  const { t } = useTranslation();
  const [openQuestId, setOpenQuestId] = useState<string | null>(null);

  const { data: rawQuests, isLoading, refetch } = useQuests();

  const quests =
    rawQuests &&
    [...rawQuests].sort(
      (a, b) =>
        Number(isReady(b)) - Number(isReady(a)) ||
        a.quest.order - b.quest.order,
    );
  const active = quests?.filter((pq) => !pq.isClaimed) ?? [];
  const claimed = quests?.filter((pq) => pq.isClaimed) ?? [];
  const doneCount = quests?.filter((pq) => pq.isCompleted).length ?? 0;
  const readyCount = active.filter(isReady).length;

  const renderList = (list: IPlayerQuest[]) =>
    list.map((pq) => (
      <QuestItem
        key={pq.id}
        pq={pq}
        isExpanded={openQuestId === pq.id}
        onToggle={() => setOpenQuestId(openQuestId === pq.id ? null : pq.id)}
      />
    ));

  return (
    <ScreenContainer
      title={t('quests.title')}
      titleIcon={questsIcon}
      onBack={goBack}
      width="lg"
      backdrop={<CabinBackdrop />}
    >
      {isLoading ? (
        <QuestsSkeleton label={t('quests.title')} />
      ) : !quests ? (
        <article className="panel fade-in">
          <ErrorView
            message={t('quests.loadError')}
            onRetry={() => refetch()}
          />
        </article>
      ) : quests.length > 0 ? (
        <section className={styles.content}>
          <ProgressSummary
            label={t('quests.done', { done: doneCount, total: quests.length })}
            value={doneCount}
            max={quests.length}
            isCompact
          >
            {readyCount > 0 && (
              <span className={styles.ready}>
                {t('quests.ready', { value: readyCount })}
              </span>
            )}
          </ProgressSummary>

          <CabinWall label={t('quests.title')} className={styles.wall}>
            <QuestBoard>
              {active.length > 0 ? (
                <Sheets>{renderList(active)}</Sheets>
              ) : (
                <BoardMessage>{t('quests.allDone')}</BoardMessage>
              )}
              {claimed.length > 0 && (
                <>
                  <h2 className={styles.heading} data-slides>
                    {t('quests.claimed')} <span>{claimed.length}</span>
                  </h2>
                  <Sheets isSmall>{renderList(claimed)}</Sheets>
                </>
              )}
            </QuestBoard>
          </CabinWall>
        </section>
      ) : (
        <CabinWall label={t('quests.title')} className={styles.wall}>
          <QuestBoard>
            <BoardMessage>{t('quests.noAvailable')}</BoardMessage>
          </QuestBoard>
        </CabinWall>
      )}
    </ScreenContainer>
  );
}
