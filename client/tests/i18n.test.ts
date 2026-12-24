import { expect, it, vi } from 'vitest';

vi.mock('i18next-http-backend', () => ({
  default: {
    type: 'backend',
    init() {},
    read: (
      _language: string,
      _namespace: string,
      done: (error: null, texts: object) => void,
    ) => done(null, {}),
  },
}));

/** Browsers say `uk-UA`; the server refuses everything but `uk` and `en`. */
it.each([
  ['uk-UA', 'uk'],
  ['en-US', 'en'],
  ['en', 'en'],
])('takes %s of the browser for %s', async (browser, expected) => {
  vi.resetModules();
  localStorage.clear();
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(browser);
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue([browser]);

  const { default: i18n, i18nInitPromise } = await import('@/i18n');
  await i18nInitPromise;
  expect(i18n.language).toBe(expected);
});
