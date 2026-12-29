import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useOtherProfile } from '@/hooks/game/useOtherProfile';
import { useSortedFriends } from '@/hooks/game/useSortedFriends';
import { useGoBack } from '@/hooks/ui/useGoBack';
import { useIOSInputFix } from '@/hooks/ui/useIOSInputFix';

import { ErrorView } from '../UI/ErrorView/ErrorView';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { Spinner } from '../UI/Spinner/Spinner';
import { PeopleIcon } from '../UI/icons/PeopleIcon';
import { ProfileModal } from '../UI/modals/ProfileModal/ProfileModal';
import { FriendList } from './FriendList';
import { FriendNetworkNote } from './FriendNetworkNote';

import { useFriendsQuery, usePlayerSearch } from '@/queries/friends.queries';

import styles from './Friends.module.css';

const MIN_QUERY = 2;
/** As long as a name may be. */
const MAX_QUERY = 20;
const TYPING_PAUSE_MS = 350;

export function Friends() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { inputProps } = useIOSInputFix();
  const { data: lists, isError, refetch } = useFriendsQuery();
  const friends = useSortedFriends();
  const { openProfile, profileModal } = useOtherProfile();

  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const typed = text.trim();
  const isSearching = typed.length >= MIN_QUERY;

  useEffect(() => {
    const timer = setTimeout(
      () => setQuery(typed.length >= MIN_QUERY ? typed : ''),
      TYPING_PAUSE_MS,
    );
    return () => clearTimeout(timer);
  }, [typed]);

  const search = usePlayerSearch(query);

  const renderResults = () => {
    if (search.isError) {
      return (
        <div className="panel">
          <ErrorView
            message={t('friends.searchError')}
            onRetry={() => search.refetch()}
          />
        </div>
      );
    }
    if (!search.data || query === '') {
      return (
        <div className={styles.loading}>
          <Spinner size="lg" />
        </div>
      );
    }
    if (search.data.length === 0) {
      return (
        <p className={`panel ${styles.empty}`}>
          {t('friends.notFound', { name: query })}
        </p>
      );
    }
    return (
      <FriendList
        title={t('friends.found')}
        players={search.data}
        onOpen={openProfile}
      />
    );
  };

  const renderLists = () => {
    if (!lists) {
      return isError ? (
        <div className="panel">
          <ErrorView
            message={t('friends.loadError')}
            onRetry={() => refetch()}
          />
        </div>
      ) : (
        <div className={styles.loading}>
          <Spinner size="lg" />
        </div>
      );
    }

    return (
      <>
        <FriendNetworkNote />
        <FriendList
          title={t('friends.incoming')}
          players={lists.incoming}
          onOpen={openProfile}
        />
        {friends.length > 0 ? (
          <FriendList
            title={t('friends.title')}
            players={friends}
            areFriends
            onOpen={openProfile}
          />
        ) : (
          <div className={`panel ${styles.empty}`}>
            <PeopleIcon size={56} />
            <p>{t('friends.empty')}</p>
          </div>
        )}
        <FriendList
          title={t('friends.outgoing')}
          players={lists.outgoing}
          onOpen={openProfile}
        />
        <FriendList
          title={t('friends.blocked')}
          players={lists.blocked}
          onOpen={openProfile}
        />
      </>
    );
  };

  return (
    <ScreenContainer title={t('friends.title')} onBack={goBack} width="md">
      <div className={styles.page}>
        <input
          type="search"
          className={styles.search}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('friends.search')}
          aria-label={t('friends.search')}
          maxLength={MAX_QUERY}
          autoComplete="off"
          enterKeyHint="search"
          spellCheck={false}
          {...inputProps}
        />
        {isSearching ? renderResults() : renderLists()}
      </div>

      <ProfileModal {...profileModal} />
    </ScreenContainer>
  );
}
