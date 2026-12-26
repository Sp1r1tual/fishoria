import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { UserRole } from '@/common/types';

import { SkeletonImage } from '../../skeletons/SkeletonImage/SkeletonImage';

import lakeView from '@/assets/ui/main_menu_background.webp';

import styles from './ProfileHero.module.css';

interface IProfileHeroProps {
  avatar: string;
  username: string;
  role: UserRole;
  /** Opens the picture in its full size. */
  isAvatarLink?: boolean;
  /** Under the name. */
  children?: ReactNode;
}

/** The player at the lake: the same in the profile and while it is edited. */
export function ProfileHero({
  avatar,
  username,
  role,
  isAvatarLink = false,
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
