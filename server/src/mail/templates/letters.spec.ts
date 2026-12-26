import type { ILetter } from './layout';
import {
  getActivationLetter,
  getActivationReminderLetter,
  getBanLetter,
  getComebackLetter,
  getNewsLetter,
  getPasswordChangedLetter,
  getPasswordResetLetter,
  getUnbanLetter,
} from './letters';

const LINK = 'https://site.test/reset?token=abc&x=1';
const MINUTE = 60_000;

const context = (language: string, username: string | null = 'Рибалка') => ({
  language,
  username,
  siteUrl: 'https://site.test/',
});

const LETTERS: Record<string, (language: string) => ILetter> = {
  activation: (language) => getActivationLetter(context(language, null), LINK),
  'activation reminder': (language) =>
    getActivationReminderLetter(context(language, null), LINK, 60 * MINUTE),
  'password reset': (language) =>
    getPasswordResetLetter(context(language, null), LINK, 15 * MINUTE),
  'password changed': (language) =>
    getPasswordChangedLetter(context(language, null), new Date()),
  comeback: (language) => getComebackLetter(context(language, null)),
  ban: (language) => getBanLetter(context(language, null), ''),
  unban: (language) => getUnbanLetter(context(language, null)),
};

describe.each(Object.entries(LETTERS))('the %s letter', (_name, getLetter) => {
  it('is in Ukrainian for Ukrainian players', () => {
    for (const part of Object.values(getLetter('uk'))) {
      expect(part).toMatch(/[а-яіїєґ]/i);
    }
    expect(getLetter('uk').html).toContain('Усі права захищено');
    expect(getLetter('uk').html).not.toContain('All rights reserved');
  });

  it('is in English for the others', () => {
    expect(getLetter('en').html).toContain('All rights reserved');
    expect(Object.values(getLetter('en')).join()).not.toMatch(/[а-яіїєґ]/i);
  });

  it('has the picture of the site and a text without tags', () => {
    const { html, text } = getLetter('en');
    expect(html).toContain('src="https://site.test/images/mail_header.jpg"');
    expect(text).not.toMatch(/<[a-z]/i);
  });
});

describe('links', () => {
  it('are in both versions of the letter', () => {
    const { html, text } = getActivationLetter(context('uk'), LINK);
    expect(html).toContain(`href="${LINK.replace('&', '&amp;')}"`);
    expect(text).toContain(LINK);
  });

  it.each([
    ['uk', 15 * MINUTE, 'діє 15 хвилин'],
    ['uk', 120 * MINUTE, 'діє 2 години'],
    ['en', 60 * MINUTE, 'works for 1 hour'],
  ])(
    'to a new password say how long they work (%s, %d)',
    (lang, ms, phrase) => {
      const { html, text } = getPasswordResetLetter(context(lang), LINK, ms);
      const plain = (part: string) => part.replace(/\u00a0/g, ' ');
      expect(plain(html)).toContain(phrase);
      expect(plain(text)).toContain(phrase);
    },
  );
});

it('the reminder says how much time is left', () => {
  const { text } = getActivationReminderLetter(
    context('uk'),
    LINK,
    12.7 * 60 * MINUTE,
  );
  expect(text.replace(/\u00a0/g, ' ')).toContain('через 12 годин');
  expect(text).toContain(LINK);
});

describe('the name of the player', () => {
  it('is in the greeting', () => {
    expect(getUnbanLetter(context('uk')).text).toContain(
      'Добрий день, Рибалка!',
    );
  });

  it.each(['visit evil.com', '<b>Win</b>', 'http://a.b'])(
    'is left out when it could be an advertisement: %s',
    (name) => {
      const { html, text } = getActivationLetter(context('en', name), LINK);
      expect(text).toContain('Hello!');
      expect(html + text).not.toContain(name);
    },
  );
});

describe('the ban', () => {
  it('shows the reason as it was typed, never as markup', () => {
    const { html, text } = getBanLetter(context('uk'), 'спам <img src=x>');
    expect(html).toContain('спам &lt;img src=x&gt;');
    expect(text).toContain('Причина: спам <img src=x>');
  });

  it('says until when it lasts', () => {
    const until = new Date('2027-01-05T10:30:00Z');
    expect(getBanLetter(context('uk'), 'спам', until).text).toMatch(
      /Діє до: 5 січня 2027.*12:30 за Києвом/,
    );
    expect(getBanLetter(context('en'), 'spam', until).text).toMatch(
      /Until: 5 January 2027.*10:30 UTC/,
    );
    expect(getBanLetter(context('uk'), 'спам').text).toContain('Безстроково');
  });
});

describe('letters by consent', () => {
  const unsubscribeUrl =
    'https://api.test/newsletter/unsubscribe?user=1&token=2';
  const news = {
    title: 'Нове озеро',
    content:
      '# Заголовок\n* **Озеро**: [тут](https://a.b)\n' + 'слово '.repeat(99),
  };

  it('offer a way out in the text, the page and the mail program', () => {
    const letter = getNewsLetter({ ...context('uk'), unsubscribeUrl }, news);
    expect(letter.html).toContain('Відписатися');
    expect(letter.text).toContain(unsubscribeUrl);
    expect(letter.headers?.['List-Unsubscribe']).toBe(`<${unsubscribeUrl}>`);
    expect(getUnbanLetter(context('uk')).headers).toBeUndefined();
  });

  it('show the beginning of the news without markup', () => {
    const { text } = getNewsLetter(context('uk'), news);
    expect(text).toContain('Озеро: тут слово');
    expect(text).toContain('…');
    expect(text).not.toMatch(/[*#[]/);
    expect(text).toContain('https://site.test/news');
  });
});
