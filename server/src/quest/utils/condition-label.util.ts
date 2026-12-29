import type { IQuestCondition } from '../entities/quest.entity';

/** Older quests have one text for every language. */
export const getConditionLabel = (
  label: IQuestCondition['label'] | undefined,
  language: string,
): string => {
  if (!label || typeof label === 'string') return label || '';
  return label[language as keyof typeof label] || label.en || '';
};
