import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import type { IPlayerQuest } from '@/common/types/player.types';

import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ErrorView } from '../UI/ErrorView/ErrorView';
import { ProgressSummary } from '../UI/ProgressSummary/ProgressSummary';
import { TwoColumns } from '../UI/TwoColumns/TwoColumns';
import { QuestsSkeleton } from './QuestsSkeleton';
import { QuestItem } from './QuestsItem';

import { useQuests } from '@/queries/quest.queries';

import questsIcon from '@/assets/ui/quests.webp';

import styles from './Quests.module.css';

const isReady = (pq: IPlayerQuest) => pq.isCompleted && !pq.isClaimed;

export function Quests() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [openQuestId, setOpenQuestId] = useState<string | null>(null);

  const { data: rawQuests, isLoading, refetch } = useQuests();

  const quests =
    rawQuests &&
    // A reward that waits comes first.
    [...rawQuests].sort(
      (a, b) =>
        Number(isReady(b)) - Number(isReady(a)) ||
        a.quest.order - b.quest.order,
    );
  const active = quests?.filter((pq) => !pq.isClaimed) ?? [];
  const claimed = quests?.filter((pq) => pq.isClaimed) ?? [];
  const doneCount = quests?.filter((pq) => pq.isCompleted).length ?? 0;
  const readyCount = active.filter(isReady).length;

  const renderList = (list: IPlayerQuest[]) => (
    <TwoColumns>
      {list.map((pq) => (
        <QuestItem
          key={pq.id}
          pq={pq}
          isExpanded={openQuestId === pq.id}
          onToggle={() => setOpenQuestId(openQuestId === pq.id ? null : pq.id)}
        />
      ))}
    </TwoColumns>
  );

  return (
    <ScreenContainer
      title={t('quests.title')}
      titleIcon={questsIcon}
      onBack={() => navigate('/')}
      width="lg"
    >
      {isLoading ? (
        <QuestsSkeleton />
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
          >
            {readyCount > 0 && (
              <span className={styles.ready}>
                {t('quests.ready', { value: readyCount })}
              </span>
            )}
          </ProgressSummary>

          {active.length > 0 && renderList(active)}
          {claimed.length > 0 && (
            <>
              <h2 className={styles.heading}>
                {t('quests.claimed')} <span>{claimed.length}</span>
              </h2>
              {renderList(claimed)}
            </>
          )}
        </section>
      ) : (
        <article className={`panel ${styles.empty}`}>
          <p>{t('quests.noAvailable')}</p>
        </article>
      )}
    </ScreenContainer>
  );
}
