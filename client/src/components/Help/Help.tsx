import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { ScreenContainer } from '@/components/UI/ScreenContainer/ScreenContainer';
import { Collapse } from '@/components/UI/Collapse/Collapse';
import { ExpandButton } from '@/components/UI/buttons/ExpandButton/ExpandButton';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';
import { GlassPanel } from '@/components/UI/GlassPanel/GlassPanel';

import { activateOnKey } from '@/common/utils/a11y.util';

import helpIcon from '@/assets/ui/help.webp';
import guideIcon from '@/assets/ui/guide.webp';

import styles from './Help.module.css';

interface IFaqSection {
  title: string;
  items: { q: string; a: string }[];
}

export function Help() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);

  const sections = t('help.sections', { returnObjects: true }) as IFaqSection[];

  return (
    <ScreenContainer
      title={t('help.title', 'Help')}
      titleIcon={helpIcon}
      onBack={() => navigate('/')}
    >
      <GlassPanel className={styles['help__guide-banner']}>
        <h2 className={styles['help__guide-title']}>
          {t('help.learnMoreFish', 'Дізнатись більше про риб:')}
        </h2>
        <WoodyButton
          variant="brown"
          size="sm"
          icon={guideIcon}
          label={t('mainMenu.guide')}
          onClick={() => navigate('/guide')}
          className={styles['help__guide-btn']}
        />
      </GlassPanel>
      <section className={styles['help__content']}>
        {Array.isArray(sections) &&
          sections.map((section, sIdx) => (
            <div
              key={sIdx}
              className={`glass ${styles['help__category-group']}`}
            >
              <h2 className={styles['help__category-title']}>
                {section.title}
              </h2>
              {section.items.map((item, iIdx) => {
                const id = `s${sIdx}-i${iIdx}`;
                const isOpen = openId === id;
                return (
                  <article
                    key={id}
                    className={`glass ${styles['help__faq-card']}`}
                    onClick={() => setOpenId(isOpen ? null : id)}
                  >
                    <div
                      className={styles['help__faq-header']}
                      role="button"
                      tabIndex={0}
                      aria-expanded={isOpen}
                      onKeyDown={activateOnKey}
                    >
                      <h3 className={styles['help__faq-q']}>{item.q}</h3>
                      <ExpandButton isExpanded={isOpen} />
                    </div>
                    <Collapse
                      isOpen={isOpen}
                      className={styles['help__faq-body']}
                    >
                      <p className={styles['help__faq-a']}>{item.a}</p>
                    </Collapse>
                  </article>
                );
              })}
            </div>
          ))}
      </section>
    </ScreenContainer>
  );
}
