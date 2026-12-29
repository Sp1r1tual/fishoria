const VOWEL = 'аеєиіїоуюя';
const CONSONANT = 'бвгґджзклмнпрстфхцчшщ';

const SOFT_HYPHEN = '\u00ad';
const MIN_PART = 3;

const WORD = new RegExp(`[${VOWEL}${CONSONANT}йь]{7,}`, 'gi');

const getKind = (letter = '') =>
  VOWEL.includes(letter) ? 'v' : CONSONANT.includes(letter) ? 'c' : 'x';

const breakWord = (word: string) => {
  const lower = word.toLowerCase();
  const kinds = [...lower].map(getKind).join('');
  let result = '';

  for (let i = 0; i < word.length; i++) {
    const before = kinds.slice(0, i);
    const after = kinds.slice(i);
    const isSyllable =
      (before.endsWith('x') && after.startsWith('c')) ||
      (before.endsWith('v') && /^c?v/.test(after)) ||
      (before.endsWith('vc') && /^cc?v/.test(after));
    const isOneSound = /^д[жз]/.test(lower.slice(i - 1));

    if (
      i >= MIN_PART &&
      word.length - i >= MIN_PART &&
      isSyllable &&
      !isOneSound
    ) {
      result += SOFT_HYPHEN;
    }
    result += word[i];
  }
  return result;
};

/** Browsers break Ukrainian words without a hyphen, `hyphens: auto` or not. */
export const hyphenate = (text: string): string =>
  text.replace(WORD, breakWord);
