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
          preview: 'Залишився один крок: підтвердьте пошту.',
          title: 'Підтвердьте свою пошту',
          paragraphs: [
            greet(context),
            'Ви зареєструвалися у Fishoria. Натисніть кнопку, щоб активувати акаунт і почати гру.',
          ],
          button: { label: 'Активувати акаунт', link },
          notes: [
            'Зробіть це протягом доби, інакше акаунт видалиться. Якщо ви не реєструвалися, просто видаліть цей лист.',
          ],
        }
      : {
          subject: 'Activate your Fishoria account',
          preview: 'One step left: confirm your email.',
          title: 'Confirm your email',
          paragraphs: [
            greet(context),
            'You signed up for Fishoria. Press the button to activate your account and start playing.',
          ],
          button: { label: 'Activate account', link },
          notes: [
            'Do it within a day, or the account will be deleted. If you did not sign up, just delete this email.',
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
          title: 'Акаунт ще не активовано',
          paragraphs: [
            greet(context),
            `Ви зареєструвалися у Fishoria, але не підтвердили пошту. Якщо цього не зробити, приблизно через ${timeLeft} акаунт видалиться.`,
          ],
          button: { label: 'Активувати акаунт', link },
          notes: ['Передумали або не реєструвалися? Нічого робити не треба.'],
        }
      : {
          subject: 'Your Fishoria account is not activated yet',
          preview: `It will be deleted in about ${timeLeft}.`,
          title: 'Your account is not activated yet',
          paragraphs: [
            greet(context),
            `You signed up for Fishoria but did not confirm your email. Unless you do, the account will be deleted in about ${timeLeft}.`,
          ],
          button: { label: 'Activate account', link },
          notes: [
            'Changed your mind or did not sign up? There is nothing to do.',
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
            'Ви попросили змінити пароль до акаунта у Fishoria. Натисніть кнопку, щоб створити новий.',
          ],
          button: { label: 'Створити пароль', link },
          notes: [
            `Посилання діє ${duration}. Якщо ви цього не просили, просто видаліть лист: пароль не зміниться.`,
          ],
        }
      : {
          subject: 'Reset your Fishoria password',
          preview: `The link works for ${duration}.`,
          title: 'Choose a new password',
          paragraphs: [
            greet(context),
            'You asked to change the password of your Fishoria account. Press the button to set a new one.',
          ],
          button: { label: 'Choose a password', link },
          notes: [
            `The link works for ${duration}. If you did not ask for this, just delete this email: your password will not change.`,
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
            'Пароль до вашого акаунта у Fishoria змінено. Якщо це були ви, нічого робити не треба.',
          ],
          details: [{ label: 'Коли', value: date }],
          button: { label: 'Це не я', link: context.siteUrl },
          notes: [
            'Якщо це не ви: на сторінці входу натисніть «Забули пароль?» і створіть новий. Змініть також пароль до своєї пошти.',
          ],
        }
      : {
          subject: 'Your Fishoria password was changed',
          preview: 'If this was not you, take your account back.',
          title: 'Password changed',
          paragraphs: [
            greet(context),
            'The password of your Fishoria account was changed. If this was you, there is nothing to do.',
          ],
          details: [{ label: 'When', value: date }],
          button: { label: 'This was not me', link: context.siteUrl },
          notes: [
            'If it was not you: choose "Forgot password?" on the login page and set a new one. Change the password of your mailbox too.',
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
            'Ви давно не заходили у Fishoria. Спорядження й улов на місці, а щоденні нагороди знову чекають.',
          ],
          button: { label: 'На риболовлю', link: context.siteUrl },
        }
      : {
          subject: 'The fish miss you',
          preview: 'Your rod is waiting on the shore.',
          title: 'Long time no see!',
          paragraphs: [
            greet(context),
            'You have not been in Fishoria for a while. Your gear and your catch are in place, and the daily rewards are waiting again.',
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
            'Вважаєте, що це помилка? Просто дайте відповідь на цей лист.',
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
          notes: ['Think this is a mistake? Just reply to this email.'],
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
          title: 'Акаунт розблоковано',
          paragraphs: [
            greet(context),
            'Ви знову можете грати у Fishoria. Увесь ваш прогрес на місці.',
          ],
          button: { label: 'Грати', link: context.siteUrl },
        }
      : {
          subject: 'Your Fishoria account is active again',
          preview: 'You can go fishing again.',
          title: 'Your account is active again',
          paragraphs: [
            greet(context),
            'You can play Fishoria again. All your progress is in place.',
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
