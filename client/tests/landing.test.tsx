import { act, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import i18n from 'i18next';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SUPPORT_EMAIL } from '@/common/constants/links';
import type { AuthModeType } from '@/common/types';
import { getAuthErrorText } from '@/common/utils/auth-error.util';
import {
  emailRules,
  PASSWORD_LENGTH,
  passwordRules,
  USERNAME_LENGTH,
  usernameRules,
} from '@/common/utils/auth-rules.util';
import { CookieConsent } from '@/components/CookieConsent/CookieConsent';
import { AuthBox } from '@/components/landing/AuthBox';
import { FEATURES, getFiles } from '@/components/landing/Features.config';
import { Lightbox } from '@/components/landing/Lightbox';
import { ResetPasswordForm } from '@/components/landing/ResetPasswordForm';
import { LegalPage } from '@/components/LegalPage/LegalPage';
import { $mainApi } from '@/http/axios';
import { AuthLayout } from '@/layouts/AuthLayout';
import { store } from '@/store/store';

import { PASSWORD_MAX_LENGTH } from '../../server/src/auth/dto/password.constants';
import en from '../public/locales/en/translation.json';
import uk from '../public/locales/uk/translation.json';
import {
  button,
  field,
  find,
  pressKey,
  render,
  renderApp,
  settle,
  setUpPage,
  typeInto,
} from './helpers';

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

setUpPage();

const text = uk.landing;
const { errors } = text.auth;
const keyOf = (name: keyof typeof errors) => `landing.auth.errors.${name}`;

const pageText = () => document.body.textContent;

const refusal = (
  status: number,
  message: string,
  config = {} as InternalAxiosRequestConfig,
) =>
  new AxiosError('Refused', undefined, config, null, {
    status,
    statusText: '',
    data: { message },
    headers: {},
    config,
  });

const realAdapter = $mainApi.defaults.adapter;
afterEach(() => {
  $mainApi.defaults.adapter = realAdapter;
});

const answer = (status: number, data: { message?: string; email?: string }) => {
  const asked: { url?: string; body: unknown }[] = [];
  $mainApi.defaults.adapter = async (config) => {
    asked.push({ url: config.url, body: JSON.parse(config.data) });
    if (status >= 400) throw refusal(status, data.message ?? '', config);
    return { status, statusText: '', data, headers: {}, config };
  };
  return asked;
};

const press = async (label: string) => {
  act(() => button(label).click());
  await settle();
};

const submit = async () => {
  act(() => find<HTMLButtonElement>('[type=submit]').click());
  await settle();
};

describe('a failed sign-in', () => {
  it.each([
    ['no answer', new AxiosError('Net'), uk.common.serverUnavailable],
    ['a broken server', refusal(500, 'Oops'), uk.common.serverUnavailable],
    ['too many tries', refusal(429, 'Throttled'), uk.error.tooManyRequests],
    [
      'a reason that the page knows',
      refusal(401, keyOf('incorrectPassword')),
      errors.incorrectPassword,
    ],
    [
      'a ban',
      refusal(401, `${keyOf('accountBanned')}:::Боти`),
      `${errors.accountBanned}: Боти`,
    ],
    ['a text for developers', refusal(400, 'Bad input'), errors.generic],
    ['a bug of the page', new TypeError('x'), errors.generic],
  ])('tells the player about %s', (_name, error, expected) => {
    expect(getAuthErrorText(i18n.t, error)).toBe(expected);
  });
});

describe('rules of the forms', () => {
  const passes = (
    { validate }: { validate: Record<string, (value?: string) => boolean> },
    value: string,
  ) => Object.values(validate).every((check) => check(value));

  it.each([
    ['name', usernameRules, USERNAME_LENGTH],
    ['password', passwordRules, PASSWORD_LENGTH],
  ])('keep to the length of a %s', (_name, rules, { min, max }) => {
    const lengths = [0, min - 1, min, max, max + 1];
    expect(lengths.map((n) => passes(rules, 'x'.repeat(n)))).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
  });

  it('have the same limit for a password as the server', () => {
    expect(PASSWORD_LENGTH.max).toBe(PASSWORD_MAX_LENGTH);
  });

  it.each([
    ['fisher@mail.com', true],
    ["o'neil+lake.1@sub.mail.co.uk", true],
    ['', false],
    ['fisher', false],
    ['fisher@mail', false],
    ['.fisher@mail.com', false],
    ['fi..sher@mail.com', false],
    ['fish er@mail.com', false],
  ])('know the address %j: %s', (email, isGood) => {
    expect(passes(emailRules, email)).toBe(isGood);
  });
});

describe('sign-in card', () => {
  const Card = ({ start = 'selection' }: { start?: AuthModeType }) => {
    const [mode, setMode] = useState(start);
    return <AuthBox mode={mode} onModeChange={setMode} />;
  };

  const signIn = async (email = 'fisher@mail.com') => {
    renderApp(<Card />);
    await press(text.auth.login);
    typeInto(field(text.login.email), email);
    typeInto(field(text.login.password), 'password1');
    await submit();
  };

  it.each([
    [401, keyOf('incorrectPassword'), errors.incorrectPassword],
    [429, 'Throttled', uk.error.tooManyRequests],
  ])(
    'shows a refusal (%i) once, on the card',
    async (status, message, seen) => {
      answer(status, { message });
      await signIn();
      expect(find('[role=alert]').textContent).toBe(seen);
      expect(store.getState().ui.toasts).toEqual([]);
    },
  );

  it('sends the letter again when the account is not active yet', async () => {
    answer(401, { message: keyOf('emailNotActivated') });
    await signIn();

    const asked = answer(200, {});
    await press(text.auth.resendActivation);
    expect(asked).toEqual([
      {
        url: '/auth/resend-activation',
        body: { email: 'fisher@mail.com', language: 'uk' },
      },
    ]);
    expect(pageText()).toContain(text.auth.activationResent);
  });

  it('asks nothing while the fields are wrong', async () => {
    const asked = answer(200, {});
    await signIn('fisher');
    expect(find('[role=alert]').textContent).toBe(uk.validation.emailFormat);
    expect(asked).toEqual([]);
  });

  it('carries the address over to the form of a lost password', async () => {
    renderApp(<Card />);
    await press(text.auth.login);
    typeInto(field(text.login.email), 'fisher@mail.com');
    await press(text.login.forgot);
    expect(field(text.login.email).value).toBe('fisher@mail.com');

    const asked = answer(200, {});
    await submit();
    expect(asked).toEqual([
      {
        url: '/auth/forgot-password',
        body: { email: 'fisher@mail.com', language: 'uk' },
      },
    ]);
    expect(pageText()).toContain(text.mailSent.title);
    expect(find('strong').textContent).toBe('fisher@mail.com');
  });

  it('registers in the language of the page', async () => {
    const asked = answer(200, {});
    renderApp(<Card />);
    await press(text.auth.register);
    typeInto(field(text.register.username), ' Fisher ');
    typeInto(field(text.login.email), 'fisher@mail.com');
    typeInto(field(text.login.password), 'password1');
    typeInto(field(text.register.confirmPassword), 'password1');
    await submit();

    expect(asked).toEqual([
      {
        url: '/auth/register',
        body: {
          username: 'Fisher',
          email: 'fisher@mail.com',
          password: 'password1',
          language: 'uk',
        },
      },
    ]);
    expect(pageText()).toContain(text.mailSent.title);
    expect(pageText()).toContain(text.auth.resendActivation);
  });

  it('says why the way through Google failed', () => {
    renderApp(<Card />, { url: `/?error=${keyOf('emailNotActivated')}` });
    expect(find('[role=alert]').textContent).toBe(errors.emailNotActivated);
  });

  it('says once that the account is active', async () => {
    renderApp(<Card start="login" />, { url: '/?activated=true' });
    expect(pageText()).toContain(text.auth.activated);

    await press(text.auth.register);
    await press(text.auth.login);
    expect(pageText()).not.toContain(text.auth.activated);
  });
});

describe('new password', () => {
  const open = async (token = 'token1') => {
    renderApp(<ResetPasswordForm />, { url: `/?token=${token}` });
    // The link is checked first, and a busy computer takes its time.
    await vi.waitFor(async () => {
      await settle();
      find('h2');
    });
  };

  it('does not open the form for a dead link', async () => {
    const asked = answer(401, { message: keyOf('invalidResetToken') });
    await open('');
    expect(pageText()).toContain(errors.invalidResetToken);
    expect(asked).toEqual([]);

    await open('old');
    expect(pageText()).toContain(errors.invalidResetToken);
    expect(document.querySelector('form')).toBeNull();
  });

  it('opens the form when the server only sleeps', async () => {
    answer(503, {});
    await open();
    expect(field(text.login.password).value).toBe('');
  });

  it('saves the password typed twice', async () => {
    const asked = answer(200, { email: 'fisher@mail.com' });
    await open();
    expect(find<HTMLInputElement>('[type=email]').value).toBe(
      'fisher@mail.com',
    );

    typeInto(field(text.login.password), 'password1');
    typeInto(field(text.register.confirmPassword), 'password2');
    await submit();
    expect(find('[role=alert]').textContent).toBe(uk.validation.mismatch);

    typeInto(field(text.register.confirmPassword), 'password1');
    await submit();
    expect(asked.at(-1)).toEqual({
      url: '/auth/reset-password',
      body: { token: 'token1', password: 'password1' },
    });
    expect(pageText()).toContain(text.resetPassword.successTitle);
  });
});

describe.each(['privacy', 'terms'] as const)('legal page: %s', (name) => {
  const titles = () =>
    [...document.querySelectorAll('h3')].map((h) => h.textContent);
  const titlesIn = (texts: typeof uk) =>
    texts[name].sections.map((s) => s.title);

  it('has the whole text in both languages', async () => {
    renderApp(<LegalPage name={name} />);
    expect(titles()).toEqual(titlesIn(uk));

    await press('English');
    expect(titles()).toEqual(titlesIn(en as typeof uk));
    expect(pageText()).toContain(en[name].intro);
  });

  it('says where to write', () => {
    renderApp(<LegalPage name={name} />);
    expect(find('article a').getAttribute('href')).toBe(
      `mailto:${SUPPORT_EMAIL}`,
    );
  });
});

describe('a legal page for a player with a session', () => {
  afterEach(() => localStorage.removeItem('hasSession'));

  it('does not wait for the server', async () => {
    localStorage.setItem('hasSession', 'true');
    const asked: unknown[] = [];
    $mainApi.defaults.adapter = (config) => {
      asked.push(config.url);
      return new Promise(() => {});
    };

    const router = createMemoryRouter(
      [
        {
          element: <AuthLayout />,
          children: [
            { path: '/terms', element: <p>the terms</p> },
            { path: '/', element: <p>the game</p> },
          ],
        },
      ],
      { initialEntries: ['/terms'] },
    );
    render(
      <Provider store={store}>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </Provider>,
    );
    await settle();
    expect(pageText()).toContain('the terms');
    expect(asked).toEqual([]);

    // The game does wait.
    await act(() => router.navigate('/'));
    await settle();
    expect(pageText()).not.toContain('the game');
    expect(asked).toHaveLength(1);
  });
});

describe('pictures of the features', () => {
  it.each(['uk', 'en'] as const)('are all there: %s', (lang) => {
    for (const feature of FEATURES) {
      const { full, picture, clip } = getFiles(feature, lang);
      expect(full, feature.id).toContain(`${feature.id}_${lang}.`);
      expect(picture, feature.id).toContain(feature.id);
      if (clip) {
        expect(clip.webm, feature.id).toContain(`${feature.id}.webm`);
        expect(clip.mp4, feature.id).toContain(`${feature.id}.mp4`);
      }
    }
  });
});

describe('screenshots', () => {
  const pictures = ['a', 'b', 'c'].map((src) => ({
    src,
    width: 16,
    height: 9,
    alt: src,
    caption: src,
  }));

  const show = (index: number) => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    render(
      <Lightbox
        pictures={pictures}
        index={index}
        onChange={onChange}
        onClose={onClose}
      />,
    );
    return { onChange, onClose };
  };

  it('go round with the arrows', () => {
    const first = show(0);
    pressKey('ArrowLeft');
    expect(first.onChange.mock.calls).toEqual([[2]]);

    const last = show(2);
    pressKey('ArrowRight');
    expect(last.onChange.mock.calls).toEqual([[0]]);
  });

  it('close on Escape', () => {
    const { onClose } = show(1);
    pressKey('Escape');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('follow the finger, but not a tap', () => {
    const { onChange } = show(1);
    const swipe = (from: number, to: number) => {
      const stage = find('img').parentElement;
      const init = { bubbles: true, pointerType: 'touch' };
      act(() => {
        stage?.dispatchEvent(
          new PointerEvent('pointerdown', { ...init, clientX: from }),
        );
        stage?.dispatchEvent(
          new PointerEvent('pointerup', { ...init, clientX: to }),
        );
      });
    };

    swipe(200, 190);
    expect(onChange).not.toHaveBeenCalled();
    swipe(200, 100);
    swipe(100, 200);
    expect(onChange.mock.calls).toEqual([[2], [0]]);
  });
});

describe('cookie bar', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks once', () => {
    vi.useFakeTimers();
    const open = () => {
      renderApp(<CookieConsent />);
      act(() => vi.advanceTimersByTime(2000));
      return document.querySelector('section');
    };

    expect(open()?.textContent).toContain('cookie');
    act(() => button(uk.cookie.accept).click());
    expect(document.querySelector('section')).toBeNull();

    render(null);
    expect(open()).toBeNull();
  });
});
