import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useNewsState } from '@/hooks/game/useNewsState';

import { Footer } from '../Footer/Footer';
import { Modal } from '../UI/modals/Modal/Modal';
import { ProfileEdit } from '../ProfileEdit/ProfileEdit';
import { GameClock } from '../UI/GameClock/GameClock';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { EditButton } from '../UI/buttons/EditButton/EditButton';
import { WeatherStatus } from '../UI/WeatherStatus/WeatherStatus';
import { OnlineDot } from '../UI/OnlineDot/OnlineDot';
import { ProgressBar } from '../UI/ProgressBar/ProgressBar';
import { Fireflies } from '../Effects/Fireflies/Fireflies';
import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';
import { PlayerSkeleton } from './PlayerSkeleton';

import { usePagesPrefetch } from '@/hooks/core/usePagesPrefetch';
import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import {
  navigateTo,
  openProfileModal,
  openWeatherModal,
} from '@/store/slices/uiSlice';
import { selectGlobalConnectionStatus } from '@/store/slices/onlineSlice';
import { usePlayerQuery } from '@/queries/player.queries';

import { getXpNeededForLevel } from '@/common/utils/experience.util';
import { resolveAvatarImg } from '@/common/utils/avatar.util';
import { getMenuActions } from './MainMenu.config';

import mainBg from '@/assets/ui/main_menu_background.webp';
import coinIcon from '@/assets/ui/coin.webp';
import boatIcon from '@/assets/ui/boat.webp';
import newsIcon from '@/assets/ui/news.webp';

import styles from './MainMenu.module.css';

export function MainMenu() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { data: player, isLoading } = usePlayerQuery();
  usePagesPrefetch(!!player);
  const { hasUnread } = useNewsState();
  const playClick = useClickSound();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isBaseModalOpen, setIsBaseModalOpen] = useState(false);
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();

  const connectionStatus = useAppSelector(selectGlobalConnectionStatus);
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);

  const level = player?.level ?? 1;
  const xp = player?.xp ?? 0;
  const money = player?.money ?? 0;
  const name = player?.user?.username ?? t('profile.defaultName');
  const avatar = player?.user?.avatar ?? 'profile_01.webp';

  const currentAvatarImg = resolveAvatarImg(avatar);

  const xpNeeded = getXpNeededForLevel(level);

  const handleOpenProfile = () => {
    playClick();
    dispatch(openProfileModal({ player: player || null }));
  };

  const menuActions = getMenuActions(t);
  const hasUnclaimedQuests = player?.playerQuests?.some(
    (pq) => pq.isCompleted && !pq.isClaimed,
  );

  return (
    <main className={`screen ${styles['main-menu']}`}>
      <div
        className={styles['main-menu__bg']}
        style={{ backgroundImage: `url(${mainBg})` }}
      >
        <Fireflies count={25} spawnRangeY={[45, 90]} />
      </div>

      <WoodyButton
        variant="brown"
        size="sm"
        className={`${styles['main-menu__news-btn']} ${styles['desktop-only']}`}
        title={t('mainMenu.news')}
        onClick={() => navigate('/news')}
        badge={hasUnread}
      >
        <img src={newsIcon} alt="" />
      </WoodyButton>

      <div className={`${styles['main-menu__content']} fade-in`}>
        {isLoading ? (
          <PlayerSkeleton />
        ) : (
          <section className={styles['main-menu__player']}>
            <div className={styles['main-menu__player-top']}>
              <button
                type="button"
                className={styles['main-menu__avatar']}
                aria-label={t('profile.playerProfile')}
                onClick={handleOpenProfile}
              >
                <SkeletonImage
                  src={currentAvatarImg}
                  alt=""
                  wrapperClassName={styles['main-menu__avatar-img']}
                  imgProps={{ referrerPolicy: 'no-referrer' }}
                />
              </button>

              <div className={styles['main-menu__player-info']}>
                <div className={styles['main-menu__name-group']}>
                  <button
                    type="button"
                    className={styles['main-menu__player-name']}
                    onClick={handleOpenProfile}
                  >
                    {name}
                  </button>
                  <EditButton
                    onClick={() => setIsProfileModalOpen(true)}
                    title={t('profile.editTitle')}
                  />
                  {onlineMode && (
                    <OnlineDot
                      status={connectionStatus}
                      className={styles['main-menu__online-dot']}
                    />
                  )}
                </div>
                <div className={styles['main-menu__level-row']}>
                  <div className={styles['main-menu__player-meta']}>
                    {t('mainMenu.level', { level })}
                  </div>
                  <div className={styles['main-menu__xp-counter']}>
                    {formatNumber(xp)} / {formatNumber(xpNeeded)}
                  </div>
                </div>
                <ProgressBar
                  value={xp}
                  max={xpNeeded}
                  color="green"
                  className={styles['main-menu__xp-bar']}
                />
              </div>
            </div>

            <div className={styles['main-menu__player-bottom']}>
              <div className={styles['main-menu__money']}>
                <img
                  src={coinIcon}
                  alt=""
                  className={styles['main-menu__coin-icon']}
                />
                {formatNumber(money)}
              </div>

              <WeatherStatus
                className={styles['main-menu__weather']}
                iconClassName={styles['main-menu__weather-icon']}
                onClick={() => dispatch(openWeatherModal())}
              />

              <GameClock
                className={styles['main-menu__time']}
                iconClassName={styles['main-menu__clock-icon']}
              />
            </div>
          </section>
        )}

        <nav className={styles['main-menu__nav']}>
          <WoodyButton
            id="btn-start-fishing"
            variant="green"
            size="lg"
            icon={boatIcon}
            label={t('mainMenu.startFishing')}
            onClick={() => dispatch(navigateTo('lakeSelect'))}
            isShining={true}
          />

          <div className={styles['main-menu__grid']}>
            {menuActions.map((item) => (
              <WoodyButton
                key={item.id}
                id={item.id}
                variant="brown"
                isTile={true}
                icon={item.icon}
                label={item.label}
                onClick={() => {
                  if (item.id === 'btn-home') {
                    setIsBaseModalOpen(true);
                  } else {
                    navigate(item.path);
                  }
                }}
                badge={
                  item.id === 'btn-quests' ? hasUnclaimedQuests : undefined
                }
              />
            ))}
            <WoodyButton
              id="btn-news"
              variant="brown"
              isTile={true}
              icon={newsIcon}
              label={t('mainMenu.news')}
              mobileOnly={true}
              onClick={() => navigate('/news')}
              badge={hasUnread}
            />
          </div>
        </nav>
      </div>
      <div className={styles['main-menu__footer-wrapper']}>
        <Footer />
      </div>

      <Modal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        title={t('profile.editTitle')}
        maxWidth="600px"
        showCloseButton
      >
        <ProfileEdit onClose={() => setIsProfileModalOpen(false)} />
      </Modal>

      <Modal
        isOpen={isBaseModalOpen}
        onClose={() => setIsBaseModalOpen(false)}
        title={t('mainMenu.base', 'База')}
        showCloseButton
      >
        <p className={styles['main-menu__base-note']}>
          {t('mainMenu.baseUnderDevelopment')}
        </p>
      </Modal>
    </main>
  );
}
