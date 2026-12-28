import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClosureWatch } from '@/components/logic/ClosureWatch';
import { Maintenance } from '@/components/errors/Maintenance';
import { $mainApi } from '@/http/axios';
import type { IClosure } from '@/services/closure.service';
import { clearAuth, setUser } from '@/store/slices/authSlice';
import { store } from '@/store/store';

import uk from '../public/locales/uk/translation.json';
import { renderApp, settle, setUpPage } from './helpers';

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));
vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

setUpPage();

const MINUTE = 60_000;
const realAdapter = $mainApi.defaults.adapter;
const leave = vi.fn();

beforeEach(() => {
  leave.mockReset();
  vi.spyOn(window.location, 'replace').mockImplementation(leave);
});
afterEach(() => {
  $mainApi.defaults.adapter = realAdapter;
  store.dispatch(clearAuth());
});

const answer = (closure: Partial<IClosure> | null) => {
  $mainApi.defaults.adapter = async (config) => ({
    status: 200,
    statusText: '',
    data: {
      closure: closure && {
        isClosed: true,
        startsAt: 1,
        closesInMs: 0,
        endsAt: null,
        messageUk: '',
        messageEn: '',
        ...closure,
      },
    },
    headers: {},
    config,
  });
};

const refuse = (message: string) => {
  $mainApi.defaults.adapter = async (config) => {
    throw new AxiosError('Refused', undefined, config, null, {
      status: 503,
      statusText: '',
      data: { message },
      headers: {},
      config,
    });
  };
};

const toasts = () => store.getState().ui.toasts.map(({ message }) => message);
/** The answer comes in several steps: longer than one `settle` on a busy PC. */
const show = async (node: React.ReactNode) => {
  const asked = vi.spyOn($mainApi, 'get');
  renderApp(node);
  await vi.waitFor(() => expect(asked).toHaveBeenCalled());
  await Promise.allSettled(asked.mock.results.map(({ value }) => value));
  await settle();
  await settle();
};
const signInAs = (role: 'PLAYER' | 'MODERATOR') =>
  store.dispatch(setUser({ id: 'u', role } as Parameters<typeof setUser>[0]));

describe('the page about the works', () => {
  it('shows what the moderator has written and the promised time', async () => {
    const end = new Date();
    end.setHours(23, 59, 59);
    answer({ endsAt: end.getTime(), messageUk: 'Нова водойма' });
    await show(<Maintenance />);
    const text = document.body.textContent;
    expect(text).toContain('Нова водойма');
    expect(text).toContain('Плануємо завершити: 23:59.');
    expect(leave).not.toHaveBeenCalled();
  });

  it('has words of its own, also when the time has passed', async () => {
    answer({ endsAt: Date.now() - MINUTE });
    await show(<Maintenance />);
    const text = document.body.textContent;
    expect(text).toContain(uk.maintenance.description);
    expect(text).toContain(uk.maintenance.late);
  });

  it('lets the player in when the game is open', async () => {
    answer(null);
    await show(<Maintenance />);
    expect(leave).toHaveBeenCalledWith('/');
  });

  it('stays when the server does not answer', async () => {
    refuse('Bad gateway');
    await show(<Maintenance />);
    expect(leave).not.toHaveBeenCalled();
  });
});

describe('in the game', () => {
  it('a refused request leads to the page without a toast', async () => {
    refuse('GAME_CLOSED');
    await expect($mainApi.get('/player/profile')).rejects.toThrow();
    expect(leave).toHaveBeenCalledWith('/maintenance');
    expect(toasts()).toEqual([]);
  });

  it('another 503 is still an outage', async () => {
    refuse('Bad gateway');
    await expect($mainApi.get('/player/profile')).rejects.toThrow();
    expect(leave).not.toHaveBeenCalled();
    expect(toasts()).toEqual([uk.common.serverUnavailable]);
  });

  it('the player is warned in time', async () => {
    signInAs('PLAYER');
    answer({ isClosed: false, closesInMs: 14.5 * MINUTE });
    await show(<ClosureWatch />);
    expect(toasts()).toEqual([
      uk.maintenance.soon.replace('{{minutes}}', '15'),
    ]);
    expect(leave).not.toHaveBeenCalled();
  });

  it.each([
    ['PLAYER', 1],
    ['MODERATOR', 0],
  ] as const)('a closed game sends away: %s, %i', async (role, times) => {
    signInAs(role);
    answer({});
    await show(<ClosureWatch />);
    expect(leave).toHaveBeenCalledTimes(times);
  });
});
