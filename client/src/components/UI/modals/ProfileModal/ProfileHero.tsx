import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { NetworkStatusType, UserRole } from '@/common/types';

import { SkeletonImage } from '../../skeletons/SkeletonImage/SkeletonImage';

import lakeView from '@/assets/ui/main_menu_background.webp';

import styles from './ProfileHero.module.css';

interface IProfileHeroProps {
  avatar: string;
  username: string;
  role: UserRole;
  isAvatarLink?: boolean;
  status?: NetworkStatusType;
  children?: ReactNode;
}

export function ProfileHero({
  avatar,
  username,
  role,
  isAvatarLink = false,
  status,
  children,
}: IProfileHeroProps) {
  const { t } = useTranslation();

  const picture = (
    <SkeletonImage
      src={avatar}
      alt=""
      wrapperClassName={styles.picture}
      imgProps={{ referrerPolicy: 'no-referrer' }}
    />
  );

  return (
    <section
      className={styles.hero}
      style={{ '--picture': `url(${lakeView})` } as CSSProperties}
    >
      <div className={styles.avatar}>
        {isAvatarLink ? (
          <a
            href={avatar}
            target="_blank"
            rel="noreferrer"
            title={t('profile.viewOriginalAvatar')}
          >
            {picture}
          </a>
        ) : (
          picture
        )}
        {status && (
          <span
            className={`${styles.status} ${styles[status]}`}
            title={t(
              `online.status.${status === 'disabled' ? 'offline' : status}`,
            )}
          />
        )}
      </div>

      <div className={styles.info}>
        <p className={styles.name}>{username}</p>
        <span className={`${styles.role} ${styles[role] ?? ''}`}>
          {t(`profile.roles.${role}`)}
        </span>
        {children}
      </div>
    </section>
  );
}
