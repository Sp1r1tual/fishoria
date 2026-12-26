import { useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Trans, useTranslation } from 'react-i18next';

import { useReadingSection } from '@/hooks/ui/useReadingSection';
import { SUPPORT_EMAIL } from '@/common/constants/links';
import { formatDate } from '@/common/utils/date.util';

import { LandingLayout } from '@/layouts/LandingLayout';
import { LanguageSwitch } from '../landing/LanguageSwitch';
import { SideNav } from '../UI/SideNav/SideNav';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';

import styles from './LegalPage.module.css';

/** Change it together with the texts. */
const UPDATED = '2026-12-24';

interface ILegalSection {
  title: string;
  text?: string;
  items?: { name: string; text: string }[];
}

interface LegalPageProps {
  /** Where the texts are. */
  name: 'privacy' | 'terms';
}

/** The privacy policy and the terms: the same page with another text. */
export function LegalPage({ name }: LegalPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { key } = useLocation();

  const sections = t(`${name}.sections`, {
    returnObjects: true,
  }) as ILegalSection[];

  const listRef = useRef<HTMLOListElement>(null);
  const { currentIndex, goTo } = useReadingSection(listRef);

  return (
    <LandingLayout hasTopBar={false}>
      <ScreenContainer
        title={t(`${name}.title`)}
        // `default`: opened by a link from outside, there is no page before it.
        onBack={() => (key === 'default' ? navigate('/') : navigate(-1))}
        showBgImage={false}
        showBlur={false}
        width="lg"
      >
        <div className={styles.page}>
          <SideNav
            label={t('legal.contents')}
            items={sections.map(({ title }, index) => ({
              title,
              mark: index + 1,
            }))}
            currentIndex={currentIndex}
            onChoose={goTo}
            className={styles.contents}
          />

          <article className={`panel ${styles.document}`}>
            <div className={styles.top}>
              <p className={styles.updated}>
                {t('legal.updated', { date: formatDate(UPDATED) })}
              </p>
              <LanguageSwitch />
            </div>

            <p className={styles.intro}>{t(`${name}.intro`)}</p>

            <ol ref={listRef} className={styles.sections}>
              {sections.map(({ title, text, items }) => (
                <li key={title} className={styles.section}>
                  <h3 className={styles.title}>{title}</h3>
                  {text && <p>{text}</p>}
                  {items && (
                    <dl className={styles.items}>
                      {items.map((item) => (
                        <div key={item.name}>
                          <dt>{item.name}</dt>
                          <dd>{item.text}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              ))}
            </ol>

            <p className={styles.contact}>
              <Trans
                t={t}
                i18nKey="legal.contact"
                values={{ email: SUPPORT_EMAIL }}
                components={{ mail: <a href={`mailto:${SUPPORT_EMAIL}`} /> }}
              />
            </p>
          </article>
        </div>
      </ScreenContainer>
    </LandingLayout>
  );
}
