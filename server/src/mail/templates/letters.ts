import { isUkrainian } from '../../common/utils/language.util';
import { renderLetter, type ILetter, type ILetterFrame } from './layout';

export interface ILetterContext extends ILetterFrame {
  username?: string | null;
}

/**
 * Anyone can register someone else's address under any name. A name that
 * could carry a link or an advertisement is left out of the letter.
 */
const PLAIN_NAME = /^[\p{L}\p{N} _'’-]{1,40}$/u;

const greet = ({ username, language }: ILetterContext): string => {
  const hello = isUkrainian(language) ? 'Добрий день' : 'Hello';
  return username && PLAIN_NAME.test(username)
    ? `${hello}, ${username}!`
    : `${hello}!`;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const formatDuration = (durationMs: number, language: string): string => {
  const isWholeHours = durationMs >= HOUR && durationMs % HOUR === 0;
  return new Intl.NumberFormat(isUkrainian(language) ? 'uk' : 'en', {
    style: 'unit',
    unit: isWholeHours ? 'hour' : 'minute',
    unitDisplay: 'long',
  }).format(Math.round(durationMs / (isWholeHours ? HOUR : MINUTE)));
};

const formatDate = (date: Date, language: string): string => {
  const isUa = isUkrainian(language);
  const dateTime = new Intl.DateTimeFormat(isUa ? 'uk' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: isUa ? 'Europe/Kyiv' : 'UTC',
  }).format(date);
  return isUa ? `${dateTime} за Києвом` : `${dateTime} UTC`;
};

export const getActivationLetter = (
  context: ILetterContext,
  link: string,
): ILetter =>
  renderLetter(
    isUkrainian(context.language)
      ? {
          subject: 'Активуйте акаунт у Fishoria',
          preview: 'Залишився один крок, і можна закидати вудку.',
          title: 'Ласкаво просимо на берег!',
          paragraphs: [
            greet(context),
            'Дякуємо за реєстрацію. Підтвердьте свою пошту, і можна закидати вудку.',
          ],
          button: { label: 'Активувати акаунт', link },
          showsLink: true,
          notes: [
            'Неактивований акаунт видаляється через добу після реєстрації.',
            'Якщо ви не реєструвалися у Fishoria, просто не зважайте на цей лист.',
          ],
        }
      : {
          subject: 'Activate your Fishoria account',
          preview: 'One step left before your first cast.',
          title: 'Welcome to the shore!',
          paragraphs: [
            greet(context),
            'Thank you for signing up. Confirm your email and you are ready to cast.',
          ],
          button: { label: 'Activate account', link },
          showsLink: true,
          notes: [
            'An account that is not activated is deleted a day after registration.',
            'If you did not sign up for Fishoria, you can ignore this email.',
          ],
        },
    context,
  );

export const getActivationReminderLetter = (
  context: ILetterContext,
  link: string,
  timeLeftMs: number,
): ILetter => {
  const hours = Math.max(1, Math.floor(timeLeftMs / HOUR));
  const timeLeft = formatDuration(hours * HOUR, context.language);

  return renderLetter(
    isUkrainian(context.language)
      ? {
          subject: 'Ваш акаунт у Fishoria ще не активовано',
          preview: `Він видалиться приблизно через ${timeLeft}.`,
          title: 'Вудка ще чекає на вас',
          paragraphs: [
            greet(context),
            `Ви зареєструвалися у Fishoria, але не підтвердили пошту. Приблизно через ${timeLeft} акаунт видалиться.`,
          ],
          button: { label: 'Активувати акаунт', link },
          showsLink: true,
          notes: [
            'Якщо ви не реєструвалися або передумали, нічого робити не треба: акаунт зникне сам.',
          ],
        }
      : {
          subject: 'Your Fishoria account is not activated yet',
          preview: `It will be deleted in about ${timeLeft}.`,
          title: 'Your rod is still waiting',
          paragraphs: [
            greet(context),
            `You signed up for Fishoria but did not confirm your email. In about ${timeLeft} the account will be deleted.`,
          ],
          button: { label: 'Activate account', link },
          showsLink: true,
          notes: [
            'If you did not sign up or changed your mind, there is nothing to do: the account will be gone by itself.',
          ],
        },
    context,
  );
};

export const getPasswordResetLetter = (
  context: ILetterContext,
  link: string,
  validForMs: number,
): ILetter => {
  const duration = formatDuration(validForMs, context.language);

  return renderLetter(
    isUkrainian(context.language)
      ? {
          subject: 'Новий пароль для Fishoria',
          preview: `Посилання діє ${duration}.`,
          title: 'Створіть новий пароль',
          paragraphs: [
            greet(context),
            'Ми отримали запит на зміну пароля до вашого акаунта.',
          ],
          button: { label: 'Створити пароль', link },
          showsLink: true,
          notes: [
            `Посилання діє ${duration} і спрацює лише один раз.`,
            'Якщо ви цього не просили, не зважайте на лист: пароль лишиться старим.',
          ],
        }
      : {
          subject: 'Reset your Fishoria password',
          preview: `The link works for ${duration}.`,
          title: 'Choose a new password',
          paragraphs: [
            greet(context),
            'We received a request to change the password of your account.',
          ],
          button: { label: 'Choose a password', link },
          showsLink: true,
          notes: [
            `The link works for ${duration} and only once.`,
            'If you did not ask for this, ignore this email: your password stays the same.',
          ],
        },
    context,
  );
};

export const getPasswordChangedLetter = (
  context: ILetterContext,
  changedAt: Date,
): ILetter => {
  const date = formatDate(changedAt, context.language);

  return renderLetter(
    isUkrainian(context.language)
      ? {
          subject: 'Пароль до Fishoria змінено',
          preview: 'Якщо це були не ви, поверніть собі доступ.',
          title: 'Пароль змінено',
          paragraphs: [
            greet(context),
            'Пароль до вашого акаунта змінено, а на всіх пристроях виконано вихід.',
          ],
          details: [{ label: 'Коли', value: date }],
          button: { label: 'Відкрити Fishoria', link: context.siteUrl },
          notes: [
            'Якщо це були ви, нічого робити не треба.',
            'Якщо не ви, відкрийте гру й натисніть «Забули пароль?», щоб створити новий. Також змініть пароль до своєї пошти: посилання приходило саме на неї.',
          ],
        }
      : {
          subject: 'Your Fishoria password was changed',
          preview: 'If this was not you, take your account back.',
          title: 'Password changed',
          paragraphs: [
            greet(context),
            'The password of your account was changed and every device was logged out.',
          ],
          details: [{ label: 'When', value: date }],
          button: { label: 'Open Fishoria', link: context.siteUrl },
          notes: [
            'If this was you, there is nothing to do.',
            'If not, open the game and choose "Forgot password?" to set a new one. Change the password of your mailbox too: the link was sent there.',
          ],
        },
    context,
  );
};

const EXCERPT_LENGTH = 320;

const getExcerpt = (markdown: string): string => {
  const text = markdown
    .replace(/^\s*#{1,6}\s.*$/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:[*+-]|\d+\.|>)\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length <= EXCERPT_LENGTH) return text;
  const cut = text.slice(0, EXCERPT_LENGTH);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
};

export const getNewsLetter = (
  context: ILetterContext,
  news: { title: string; content: string },
): ILetter => {
  const isUa = isUkrainian(context.language);
  const excerpt = getExcerpt(news.content);

  return renderLetter(
    {
      subject: news.title,
      preview: excerpt.slice(0, 120),
      title: news.title,
      paragraphs: excerpt ? [excerpt] : [],
      button: {
        label: isUa ? 'Читати в грі' : 'Read in the game',
        link: `${context.siteUrl.replace(/\/+$/, '')}/news`,
      },
    },
    context,
  );
};

export const getComebackLetter = (context: ILetterContext): ILetter =>
  renderLetter(
    isUkrainian(context.language)
      ? {
          subject: 'Риба вже скучила',
          preview: 'Ваша вудка чекає на березі.',
          title: 'Давно не бачилися!',
          paragraphs: [
            greet(context),
            'На озерах тихо, а клює добре. Заходьте закинути вудку: спорядження й улов на місці, а щоденні нагороди знову чекають.',
          ],
          button: { label: 'На риболовлю', link: context.siteUrl },
        }
      : {
          subject: 'The fish miss you',
          preview: 'Your rod is waiting on the shore.',
          title: 'Long time no see!',
          paragraphs: [
            greet(context),
            'The lakes are quiet and the fish are biting. Come back for a cast: your gear and your catch are in place, and the daily rewards are waiting again.',
          ],
          button: { label: 'Go fishing', link: context.siteUrl },
        },
    context,
  );

export const getBanLetter = (
  context: ILetterContext,
  reason: string,
  expiresAt?: Date | null,
): ILetter => {
  const until = expiresAt && formatDate(expiresAt, context.language);

  return renderLetter(
    isUkrainian(context.language)
      ? {
          subject: 'Ваш акаунт у Fishoria заблоковано',
          preview: until ? `Блокування діє до ${until}.` : 'Причина в листі.',
          title: 'Акаунт заблоковано',
          paragraphs: [
            greet(context),
            'Модератор заблокував ваш акаунт у Fishoria.',
          ],
          details: [
            { label: 'Причина', value: reason || 'Не вказано' },
            { label: 'Діє до', value: until || 'Безстроково' },
          ],
          notes: [
            'Вважаєте, що це помилка? Просто дайте відповідь на цей лист, і ми переглянемо рішення.',
          ],
        }
      : {
          subject: 'Your Fishoria account is suspended',
          preview: until
            ? `Suspended until ${until}.`
            : 'The reason is inside.',
          title: 'Account suspended',
          paragraphs: [
            greet(context),
            'A moderator has suspended your Fishoria account.',
          ],
          details: [
            { label: 'Reason', value: reason || 'Not given' },
            { label: 'Until', value: until || 'Permanent' },
          ],
          notes: [
            'Think this is a mistake? Just reply to this email and we will look at it again.',
          ],
        },
    context,
  );
};

export const getUnbanLetter = (context: ILetterContext): ILetter =>
  renderLetter(
    isUkrainian(context.language)
      ? {
          subject: 'Ваш акаунт у Fishoria розблоковано',
          preview: 'Можна знову на риболовлю.',
          title: 'З поверненням на берег!',
          paragraphs: [
            greet(context),
            'Ваш акаунт розблоковано. Вудка чекає там, де ви її лишили.',
          ],
          button: { label: 'Грати', link: context.siteUrl },
        }
      : {
          subject: 'Your Fishoria account is active again',
          preview: 'You can go fishing again.',
          title: 'Welcome back to the shore!',
          paragraphs: [
            greet(context),
            'Your account is active again. Your rod is where you left it.',
          ],
          button: { label: 'Play', link: context.siteUrl },
        },
    context,
  );

export interface IReportRow {
  label: string;
  value: string;
}

/** Only the owner of the game reads it: there is no English version. */
export const getReportLetter = (
  context: ILetterContext,
  rows: IReportRow[],
): ILetter =>
  renderLetter(
    {
      subject: 'Fishoria: підсумки тижня',
      preview: rows
        .slice(0, 2)
        .map(({ label, value }) => `${label}: ${value}`)
        .join(' · '),
      title: 'Підсумки тижня',
      paragraphs: ['Що було на озерах за останні 7 днів.'],
      details: rows,
      button: { label: 'Відкрити гру', link: context.siteUrl },
    },
    context,
  );
