import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { usePageTurn } from '@/hooks/ui/usePageTurn';
import { useGoBack } from '@/hooks/ui/useGoBack';
import { useMediaQuery } from '@/hooks/ui/useMediaQuery';

import { CabinBackdrop, CabinWall } from '../UI/Cabin/Cabin';
import { CategoryTabs } from '../UI/CategoryTabs/CategoryTabs';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { SideNav } from '../UI/SideNav/SideNav';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { SearchIcon } from '../UI/icons/SearchIcon';
import { HelpQuestion } from './HelpQuestion';
import { HELP_TOPICS } from './Help.config';
import { searchHelp, type IHelpMatch, type IHelpTopic } from './help-search';

import helpIcon from '@/assets/ui/help.webp';
import guideIcon from '@/assets/ui/guide.webp';

import styles from './Help.module.css';

export function Help() {
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { t } = useTranslation();
  const isWide = useMediaQuery('(min-width: 700px)');

  const [topicIndex, setTopicIndex] = useState(0);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const topics = t('help.sections', { returnObjects: true }) as IHelpTopic[];
  const isSearching = search.trim().length > 1;
  const topic = topics[topicIndex];

  const list: IHelpMatch[] = isSearching
    ? searchHelp(topics, search)
    : topic.items.map((item, itemIndex) => ({
        ...item,
        topicIndex,
        itemIndex,
      }));

  const { zoneRef, leave } = usePageTurn(
    `${topicIndex}${isSearching ? '-search' : ''}`,
    'Y',
  );

  const chooseTopic = (index: number) => {
    if (isWide && index !== topicIndex) leave(index > topicIndex ? 1 : -1);
    setTopicIndex(index);
    setSearch('');
    setOpenId(null);
    if (isWide) window.scrollTo({ top: 0 });
  };

  const questions = (
    <section className={`panel ${styles.panel}`}>
      <SectionHeader title={isSearching ? t('help.found') : topic.title}>
        <span className={styles.count}>{list.length}</span>
      </SectionHeader>

      {list.length === 0 && (
        <p className={styles.nothing}>{t('help.nothing')}</p>
      )}
      <div className={styles.questions}>
        {list.map((item) => {
          const id = `${item.topicIndex}-${item.itemIndex}`;
          return (
            <HelpQuestion
              key={id}
              question={item.q}
              answer={item.a}
              picture={HELP_TOPICS[item.topicIndex]?.pictures?.[item.itemIndex]}
              topic={isSearching ? topics[item.topicIndex].title : undefined}
              isOpen={openId === id}
              onToggle={() => setOpenId(openId === id ? null : id)}
            />
          );
        })}
      </div>
    </section>
  );

  return (
    <ScreenContainer
      title={t('help.title')}
      titleIcon={helpIcon}
      onBack={goBack}
      width="lg"
      backdrop={<CabinBackdrop />}
    >
      <CabinWall label={t('help.title')} className={styles.content}>
        <div className={`panel ${styles.top}`}>
          <label className={styles.search}>
            <SearchIcon />
            <input
              type="search"
              value={search}
              placeholder={t('help.search')}
              aria-label={t('help.search')}
              autoComplete="off"
              enterKeyHint="search"
              onChange={(e) => {
                setSearch(e.target.value);
                setOpenId(null);
              }}
            />
          </label>
          <WoodyButton
            variant="green"
            className={styles.guide}
            icon={guideIcon}
            label={t('help.fishGuide')}
            onClick={() => navigate('/guide')}
          />
        </div>

        {isWide ? (
          <div className={styles.columns}>
            <SideNav
              label={t('help.title')}
              items={topics.map(({ title }, index) => ({
                title,
                mark: <img src={HELP_TOPICS[index]?.icon} alt="" />,
              }))}
              currentIndex={isSearching ? -1 : topicIndex}
              onChoose={chooseTopic}
            />
            <div ref={zoneRef} className={styles.zone}>
              <div key={topicIndex} data-page>
                {questions}
              </div>
            </div>
          </div>
        ) : (
          <CategoryTabs
            tabs={topics.map(({ title }, index) => ({
              id: String(index),
              label: title,
            }))}
            activeTab={isSearching ? '' : String(topicIndex)}
            onChange={(id) => chooseTopic(Number(id))}
          >
            {questions}
          </CategoryTabs>
        )}
      </CabinWall>
    </ScreenContainer>
  );
}
