import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, beforeEach, vi } from 'vitest';

import type { IPlayerProfile } from '@/common/types';
import { PLAYER_KEYS } from '@/queries/player.queries';
import { removeToast } from '@/store/slices/uiSlice';
import { store } from '@/store/store';

import en from '../public/locales/en/translation.json';
import uk from '../public/locales/uk/translation.json';

/*
 * A page for the tests of components. A file that needs it calls `setUpPage()`
 * and has the mocks of its own: Vitest lifts `vi.mock` only in the test file.
 */

let root: Root;

/** An empty page in Ukrainian for every test of the file. */
export const setUpPage = () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

  beforeAll(async () => {
    await i18n.use(initReactI18next).init({
      lng: 'uk',
      resources: { uk: { translation: uk }, en: { translation: en } },
      interpolation: { escapeValue: false },
    });
  });

  beforeEach(() => {
    const host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    act(() => root.unmount());
    document.body.innerHTML = '';
    localStorage.clear();
    sessionStorage.clear();
    for (const { id } of store.getState().ui.toasts) {
      store.dispatch(removeToast(id));
    }
    await i18n.changeLanguage('uk');
  });
};

export const render = (node: ReactNode) => act(() => root.render(node));

interface IAppOptions {
  /** What the server knows about the player. */
  player?: Partial<IPlayerProfile>;
  url?: string;
}

/** With everything that a component finds around it in the game. */
export const renderApp = (
  node: ReactNode,
  { player, url = '/' }: IAppOptions = {},
) => {
  const client = new QueryClient();
  if (player) client.setQueryData(PLAYER_KEYS.profile(), player);

  return render(
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>{node}</MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
};

/** Throws when there is nothing: the test must not go on without it. */
export const must = <T,>(value: T | null | undefined): T => {
  if (value == null) throw new Error('Not on the page');
  return value;
};

export const find = <T extends HTMLElement>(selector: string) =>
  must(document.querySelector<T>(selector));

/** The button with this text or this name for a screen reader. */
export const button = (text: string) =>
  must(
    [...document.querySelectorAll('button')].find((b) =>
      `${b.textContent} ${b.getAttribute('aria-label')}`.includes(text),
    ),
  );

/** The field with this label. */
export const field = (label: string) =>
  must(
    [...document.querySelectorAll('label')].find(
      (l) => l.textContent === label,
    ),
  ).control as HTMLInputElement;

export const typeInto = (input: HTMLInputElement, text: string) =>
  act(() => {
    // React listens to the native setter, not to the property.
    const { set } = must(
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'),
    );
    set?.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

/** Presses a key where the focus is. */
export const pressKey = (key: string) => {
  const event = new KeyboardEvent('keydown', {
    key,
    code: key === ' ' ? 'Space' : key,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(event);
  });
  return event;
};

/** Lets the checks of a form and the answer of a fake server come. */
export const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
  });
