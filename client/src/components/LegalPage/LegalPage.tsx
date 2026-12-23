import { useNavigate } from 'react-router';

import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { Bubbles } from '../UI/Bubbles/Bubbles';

import styles from './LegalPage.module.css';

interface LegalPageProps {
  title: string;
  text: string;
}

/** The privacy policy and the terms: the same page with another text. */
export function LegalPage({ title, text }: LegalPageProps) {
  const navigate = useNavigate();

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.backgroundGradients} />
      <Bubbles count={45} isFixed />

      <ScreenContainer
        title={title}
        onBack={() =>
          window.history.length > 1 ? navigate(-1) : navigate('/')
        }
        className={styles.legal}
        showBgImage={false}
        showBlur={false}
      >
        <section className={styles.content}>
          <div className={`glass ${styles.textBlock}`}>
            <p className={styles.text}>{text}</p>
          </div>
        </section>
      </ScreenContainer>
    </div>
  );
}
