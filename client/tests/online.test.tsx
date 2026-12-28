import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IFishCatch } from '@/common/types';
import { FISH_SPECIES } from '@/common/configs/game';
import { CatchSync } from '@/components/GameCanvas/CatchSync';
import { ExitConfirm } from '@/components/HUD/ExitConfirm';
import { GameChat } from '@/components/HUD/GameChat/GameChat';
import { LakeSelect } from '@/components/LakeSelect/LakeSelect';
import { useGlobalSockets } from '@/hooks/core/useGlobalSockets';
import { clearAuth, setUser } from '@/store/slices/authSlice';
import {
  resetGame,
  setCatch,
  setCurrentLake,
  setPhase,
} from '@/store/slices/gameSlice';
import {
  addChatMessage,
  resetOnline,
  setConnectionStatus,
  setRoomState,
} from '@/store/slices/onlineSlice';
import { updateSettings } from '@/store/slices/settingsSlice';
import { navigateTo } from '@/store/slices/uiSlice';
import { store } from '@/store/store';

import uk from '../public/locales/uk/translation.json';
import { button, find, renderApp, settle, setUpPage } from './helpers';

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));
vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

const refresh = vi.hoisted(() => vi.fn());
vi.mock(import('@/http/interceptors/auth.interceptor'), async (original) => ({
  ...(await original()),
  refreshToken: refresh,
}));

const net = vi.hoisted(() => {
  const createEmitter = () => {
    const handlers = new Map<string, Set<(data?: unknown) => void>>();
    return {
      on: (event: string, handler: (data?: unknown) => void) => {
        handlers.set(event, (handlers.get(event) ?? new Set()).add(handler));
      },
      off: (event: string, handler: (data?: unknown) => void) => {
        handlers.get(event)?.delete(handler);
      },
      tell: (event: string, data?: unknown) =>
        [...(handlers.get(event) ?? [])].forEach((handler) => handler(data)),
    };
  };
  const manager = createEmitter();
  const calls: string[] = [];
  const sent: [string, unknown][] = [];
  const createSocket = (name: string) => {
    const socket = {
      ...createEmitter(),
      io: manager,
      connected: false,
      active: false,
      connect: () => {
        calls.push(`${name} on`);
        socket.active = true;
      },
      disconnect: () => {
        calls.push(`${name} off`);
        socket.active = false;
        socket.connected = false;
      },
      emit: (event: string, data: unknown) => sent.push([event, data]),
    };
    return socket;
  };
  const sockets = {
    chat: createSocket('chat'),
    game: createSocket('game'),
  };
  return { manager, calls, sent, sockets };
});

vi.mock('socket.io-client', () => ({
  io: (url: string) => net.sockets[url.split('/').at(-1) as 'chat' | 'game'],
}));

setUpPage();

const { chat } = net.sockets;
const ALL_AGAIN = ['chat off', 'game off', 'chat on', 'game on'];
const status = () => store.getState().online.connectionStatus;
const tell = (event: string, data?: unknown) =>
  act(() =>
    (chat.tell as (event: string, data?: unknown) => void)(event, data),
  );
const connect = () => {
  chat.connected = true;
  net.manager.tell('open');
  tell('connect');
};
const comeBack = () =>
  act(() => void window.dispatchEvent(new Event('online')));

const Sockets = () => {
  useGlobalSockets();
  return null;
};

beforeEach(() => {
  localStorage.setItem('hasSession', 'true');
  store.dispatch(updateSettings({ onlineMode: true }));
  store.dispatch(
    setUser({ id: 'u1', username: 'Fisher', role: 'PLAYER' } as never),
  );
  refresh.mockReset().mockResolvedValue(undefined);
  net.calls.length = 0;
  net.sent.length = 0;
  chat.connected = false;
});
afterEach(() => {
  act(() => {
    store.dispatch(clearAuth());
    store.dispatch(resetOnline());
    store.dispatch(resetGame());
    store.dispatch(setCurrentLake(null));
  });
});

describe('the connection', () => {
  const open = () => {
    renderApp(<Sockets />, {});
    net.calls.length = 0;
  };

  it('is not lost while the server wakes up', () => {
    open();
    expect(status()).toBe('connecting');
    net.manager.tell('error');
    tell('connect_error', new Error('xhr poll error'));
    expect(status()).toBe('connecting');
    connect();
    expect(status()).toBe('online');
    expect(store.getState().online.connectingSince).toBeNull();
  });

  it('is tried again at once when the player is back', () => {
    open();
    comeBack();
    expect(net.calls).toEqual([]);

    net.manager.tell('error');
    comeBack();
    expect(net.calls).toEqual(ALL_AGAIN);

    connect();
    net.calls.length = 0;
    comeBack();
    expect(net.calls).toEqual([]);
  });

  it('comes back after the server has closed it', () => {
    open();
    connect();
    net.calls.length = 0;
    chat.connected = false;
    tell('disconnect', 'io server disconnect');
    expect(status()).toBe('connecting');
    expect(net.calls).toEqual(ALL_AGAIN);
  });

  it('takes a fresh token once when it is refused', async () => {
    open();
    const refuse = async () => {
      chat.active = false;
      tell('connect_error', new Error('error.socket.auth_error'));
      await settle();
    };
    await refuse();
    expect(refresh).toHaveBeenCalledOnce();
    expect(net.calls).toEqual(ALL_AGAIN);
    expect(status()).toBe('connecting');

    await refuse();
    expect(refresh).toHaveBeenCalledOnce();
    expect(status()).toBe('error');
  });

  it('does not end because of one bad request', async () => {
    open();
    connect();
    tell('exception', { message: 'Internal server error' });
    await settle();
    expect(status()).toBe('online');
    expect(store.getState().ui.toasts).toHaveLength(1);
  });
});

describe('a player whose server is asleep', () => {
  it('goes to the lake at once, and stays in the online mode', () => {
    store.dispatch(setConnectionStatus('connecting'));
    store.dispatch(navigateTo('lakeSelect'));
    renderApp(<LakeSelect />, { player: { level: 1 } });
    act(() => button(uk.lakeSelect.go).click());
    expect(store.getState().ui.screen).toBe('game');
    expect(store.getState().game.currentLakeId).toBe('forest_lake');
    expect(store.getState().settings.onlineMode).toBe(true);
  });

  it('sees in the chat what is going on', () => {
    store.dispatch(setConnectionStatus('connecting'));
    renderApp(<GameChat />, {});
    act(() => button(uk.hud.chat.tabs.events).click());
    expect(find('[role=log]').textContent).toContain(uk.hud.chat.waking);

    act(() => void store.dispatch(setConnectionStatus('online')));
    expect(find('[role=log]').textContent).toBe(uk.hud.chat.no_events);
  });

  it.each([
    ['PLAYER', 0],
    ['MODERATOR', 1],
  ] as const)('lets a %s delete %i messages of others', (role, count) => {
    store.dispatch(
      setUser({ id: 'me', role } as Parameters<typeof setUser>[0]),
    );
    renderApp(<GameChat />, {});
    act(
      () =>
        void store.dispatch(
          addChatMessage({
            id: 'msg_1_other',
            type: 'chat',
            user: 'Perch',
            userId: 'other',
            isModerator: false,
            text: 'spam',
            timestamp: new Date().toISOString(),
          }),
        ),
    );
    act(() => button(uk.hud.chat.tabs.messages).click());
    expect(find('[role=log]').textContent).toContain('spam');
    expect(
      document.querySelectorAll(`[aria-label="${uk.common.delete}"]`),
    ).toHaveLength(count);
  });

  it('tells about the biggest fish when the server is awake', () => {
    const land = (weight: number) =>
      act(
        () =>
          void store.dispatch(
            setCatch({
              type: 'fish',
              species: FISH_SPECIES.pike,
              weight,
              length: 40,
              baitUsed: 'live_bait',
              method: 'float',
              lakeId: 'forest_lake',
              lakeName: '',
            } as IFishCatch),
          ),
      );
    renderApp(<CatchSync sceneRef={{ current: null }} />, {});
    [2, 7, 3].forEach(land);
    expect(net.sent).toEqual([]);

    act(
      () =>
        void store.dispatch(
          setRoomState({ lakeId: 'forest_lake', onlineCount: 1, users: [] }),
        ),
    );
    expect(net.sent).toEqual([
      ['chat:catch_event', expect.objectContaining({ weight: 7 })],
    ]);

    land(4);
    expect(net.sent).toHaveLength(2);
  });
});

describe('a player with a phone', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('closes the chat with a double tap and hits nothing under it', () => {
    vi.useFakeTimers();
    const phone = window.matchMedia('all');
    vi.spyOn(phone, 'matches', 'get').mockReturnValue(true);
    vi.spyOn(window, 'matchMedia').mockReturnValue(phone);
    const shield = () => document.querySelector<HTMLElement>('[class*=shield]');
    const panel = () => find('section').className;

    renderApp(<GameChat />, {});
    act(
      () =>
        void store.dispatch(
          addChatMessage({
            id: `msg_${Date.now()}_other`,
            type: 'chat',
            user: 'Perch',
            userId: 'other',
            isModerator: false,
            text: 'evening',
            timestamp: new Date().toISOString(),
          }),
        ),
    );
    expect(shield()).toBeNull();

    act(() => button('Perch').click());
    expect(panel()).toContain('open');
    expect(find('[role=log]').textContent).toContain('evening');

    act(() => button(uk.nav.close).click());
    expect(panel()).not.toContain('open');
    act(() => shield()?.click());
    expect(panel()).not.toContain('open');

    act(() => void vi.advanceTimersByTime(600));
    expect(shield()).toBeNull();
  });

  it('is told what will be lost before leaving the lake', () => {
    const onConfirm = vi.fn();
    renderApp(<ExitConfirm onConfirm={onConfirm} onCancel={vi.fn()} />, {});
    const text = () => find('[role=dialog]').textContent;
    expect(text()).toContain(uk.hud.exit.menu);

    act(() => void store.dispatch(setPhase('waiting')));
    expect(text()).toContain(uk.hud.exit.cast);

    act(() => void store.dispatch(setPhase('reeling')));
    expect(text()).toContain(uk.hud.exit.fish);
    expect(onConfirm).not.toHaveBeenCalled();

    act(() => button(uk.hud.exit.confirm).click());
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
