import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ErrorView } from '../UI/ErrorView/ErrorView';
import { QuestsSkeleton } from './QuestsSkeleton';
import { QuestItem } from './QuestsItem';

import { useQuests } from '@/queries/quest.queries';

import questsIcon from '@/assets/ui/quests.webp';

import styles from './Quests.module.css';

export function Quests() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [openQuestId, setOpenQuestId] = useState<string | null>(null);

  const { data: rawQuests, isLoading, refetch } = useQuests();

  const [isLateContent] = useState(isLoading);
  const lateFade = isLateContent ? 'fade-in' : '';

  const quests =
    rawQuests && [...rawQuests].sort((a, b) => a.quest.order - b.quest.order);

  return (
    <ScreenContainer
      title={t('quests.title')}
      titleIcon={questsIcon}
      onBack={() => navigate('/')}
    >
      <section className={styles['quests__content']}>
        {isLoading ? (
          <QuestsSkeleton />
        ) : !quests ? (
          <article className="glass fade-in">
            <ErrorView
              message={t('quests.loadError')}
              onRetry={() => refetch()}
            />
          </article>
        ) : quests.length > 0 ? (
          <div className={`${styles.quest_list} ${lateFade}`}>
            {quests.map((pq) => (
              <QuestItem
                key={pq.id}
                pq={pq}
                isExpanded={openQuestId === pq.id}
                onToggle={() =>
                  setOpenQuestId(openQuestId === pq.id ? null : pq.id)
                }
              />
            ))}
          </div>
        ) : (
          <article className={`glass ${styles['quests__card']} ${lateFade}`}>
            <p>{t('quests.noAvailable')}</p>
          </article>
        )}
      </section>
    </ScreenContainer>
  );
}
