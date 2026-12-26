import { Collapse } from '../UI/Collapse/Collapse';
import { ExpandButton } from '../UI/buttons/ExpandButton/ExpandButton';

import styles from './Help.module.css';

interface IHelpQuestionProps {
  question: string;
  answer: string;
  picture?: string;
  /** Where it was found, when the list is of different topics. */
  topic?: string;
  isOpen: boolean;
  onToggle: () => void;
}

export const HelpQuestion = ({
  question,
  answer,
  picture,
  topic,
  isOpen,
  onToggle,
}: IHelpQuestionProps) => (
  <article
    className={`panel-inset ${styles.question} ${isOpen ? styles.open : ''}`}
  >
    <h3>
      <button
        type="button"
        className={styles.head}
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        {picture && <img src={picture} alt="" className={styles.picture} />}
        <span className={styles.text}>
          {topic && <span className={styles.found}>{topic}</span>}
          {question}
        </span>
        <ExpandButton isExpanded={isOpen} />
      </button>
    </h3>
    <Collapse isOpen={isOpen}>
      <p className={styles.answer}>{answer}</p>
    </Collapse>
  </article>
);
