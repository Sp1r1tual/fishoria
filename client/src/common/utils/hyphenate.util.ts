const VOWEL = 'аеєиіїоуюя';
const CONSONANT = 'бвгґджзклмнпрстфхцчшщ';

const SOFT_HYPHEN = '\u00ad';
const MIN_PART = 3;
const LONG_WORD = 9;
const LONG_NAME = 13;

const WORD = new RegExp(`[${VOWEL}${CONSONANT}йь]+`, 'gi');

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
export const hyphenate = (text: string, longWord = LONG_WORD): string =>
  text.replace(WORD, (word) =>
    word.length < longWord ? word : breakWord(word),
  );

/** The words of a name go to the next line: only the longest are broken. */
export const hyphenateName = (name: string, longWord = LONG_NAME): string =>
  hyphenate(name, longWord);
