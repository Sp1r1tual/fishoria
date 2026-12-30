import { act } from 'react';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IFriend, IFriendLists, IPlayerProfile } from '@/common/types';
import { Friends } from '@/components/Friends/Friends';
import { ProfileEdit } from '@/components/ProfileEdit/ProfileEdit';
import { Conversation } from '@/components/Friends/Conversation';
import { FriendButton } from '@/components/Friends/FriendButton';
import { FriendPanel } from '@/components/Friends/FriendPanel';
import { FriendsButton } from '@/components/Friends/FriendsButton';
import { useAppSelector } from '@/hooks/core/useAppStore';
import { useFriendEvents } from '@/hooks/game/useFriendEvents';
import { GameChat } from '@/components/HUD/GameChat/GameChat';
import { FRIENDS_KEYS } from '@/queries/friends.queries';
import { AvatarService } from '@/services/avatar.service';
import { FriendsService } from '@/services/friends.service';
import { PlayerService } from '@/services/player.service';
import { clearAuth, setUser } from '@/store/slices/authSlice';
import { setCurrentLake } from '@/store/slices/gameSlice';
import {
  addChatMessage,
  setConnectionStatus,
} from '@/store/slices/onlineSlice';
import { updateSettings } from '@/store/slices/settingsSlice';
import {
  closeConversation,
  navigateTo,
  openConversation,
} from '@/store/slices/uiSlice';
import { store } from '@/store/store';

import uk from '../public/locales/uk/translation.json';
import { button, find, must, renderApp, setUpPage, typeInto } from './helpers';

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

const socket = vi.hoisted(() => {
  const handlers = new Map<string, (data?: unknown) => void>();
  return {
    connected: true,
    on: (event: string, handler: (data?: unknown) => void) =>
      void handlers.set(event, handler),
    off: (event: string) => void handlers.delete(event),
    emit: () => {},
    tell: (event: string, data?: unknown) => handlers.get(event)?.(data),
  };
});
vi.mock(import('@/services/socket.service'), async (original) => ({
  ...(await original()),
  getChatSocket: () => socket as never,
}));

vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

setUpPage();

const texts = uk.friends;

const friend = (id: string): IFriend => ({
  id,
  username: id,
  avatar: null,
  role: 'PLAYER',
  level: 2,
});

const LISTS: IFriendLists = {
  friends: [friend('Anna'), friend('Bohdan'), friend('Vira')],
  incoming: [friend('Hryts')],
  outgoing: [friend('Dana')],
  blocked: [],
};
const NOBODY: IFriendLists = {
  friends: [],
  incoming: [],
  outgoing: [],
  blocked: [],
};

let client: QueryClient;

/** A set time is not enough when the computer is busy with other tests. */
const settle = () =>
  act(async () => {
    for (
      let turn = 0;
      turn < 5 || client?.isFetching({ queryKey: ['friends'] });
      turn++
    ) {
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
  });

const open = async (node: React.ReactNode, lists?: IFriendLists) => {
  client = new QueryClient();
  if (lists) client.setQueryData(FRIENDS_KEYS.lists, lists);
  const player = {
    level: 1,
    lakeStats: [],
    user: { id: 'me' },
  } as unknown as IPlayerProfile;
  renderApp(node, { client, player });
  await settle();
};

const names = () =>
  [...document.querySelectorAll('li')].map((li) => li.textContent ?? '');

beforeEach(() => {
  vi.spyOn(FriendsService, 'getOnline').mockResolvedValue({
    Vira: 'forest_lake',
    Bohdan: null,
  });
  vi.spyOn(FriendsService, 'getUnread').mockResolvedValue({});
  vi.spyOn(FriendsService, 'getStats').mockResolvedValue([]);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  act(() => {
    store.dispatch(setConnectionStatus('offline'));
    store.dispatch(closeConversation());
    store.dispatch(navigateTo('mainMenu'));
    store.dispatch(setCurrentLake(null));
    store.dispatch(updateSettings({ onlineMode: true }));
    store.dispatch(clearAuth());
  });
  vi.restoreAllMocks();
});

describe('friends', () => {
  it('puts those in the game first and says where they are', async () => {
    store.dispatch(setConnectionStatus('online'));
    await open(<Friends />, LISTS);

    const lines = names();
    expect(lines.map((line) => line.match(/[A-Z][a-z]+/)?.[0])).toEqual([
      'Hryts',
      'Bohdan',
      'Vira',
      'Anna',
      'Dana',
    ]);
    expect(lines[1]).toContain(texts.inMenu);
    expect(lines[2]).toContain(uk.lakes.forest_lake.name);
    expect(lines[3]).toContain(texts.offline);
    expect(lines[0]).not.toContain(texts.offline);
  });

  it('says nothing about who is in the game without a connection', async () => {
    await open(<Friends />, LISTS);
    expect(document.body.textContent).not.toContain(texts.offline);
    expect(FriendsService.getOnline).not.toHaveBeenCalled();
  });

  it('accepts a request', async () => {
    const change = vi
      .spyOn(FriendsService, 'change')
      .mockResolvedValue({ ...NOBODY, friends: [friend('Hryts')] });
    await open(<Friends />, { ...NOBODY, incoming: [friend('Hryts')] });

    act(() => button(texts.short.accept).click());
    await settle();

    expect(change).toHaveBeenCalledWith('accept', 'Hryts');
    expect(document.body.textContent).not.toContain(texts.incoming);
    expect(names()).toHaveLength(1);
  });

  it('finds a player and sends a request', async () => {
    const search = vi
      .spyOn(FriendsService, 'search')
      .mockResolvedValue([friend('Olena')]);
    const change = vi
      .spyOn(FriendsService, 'change')
      .mockResolvedValue({ ...NOBODY, outgoing: [friend('Olena')] });
    await open(<Friends />, NOBODY);
    expect(document.body.textContent).toContain(texts.empty);

    vi.useFakeTimers();
    typeInto(find<HTMLInputElement>('input'), ' Ol ');
    act(() => void vi.runOnlyPendingTimers());
    vi.useRealTimers();
    await settle();
    expect(search).toHaveBeenCalledExactlyOnceWith('Ol');

    act(() => button(texts.short.add).click());
    await settle();
    expect(change).toHaveBeenCalledWith('add', 'Olena');
    expect(button(texts.short.cancel)).toBeTruthy();
  });

  it('asks before it removes a friend', async () => {
    vi.spyOn(PlayerService, 'getOtherProfile').mockResolvedValue({
      id: 'p',
      level: 2,
      createdAt: '2026-12-01',
      user: { ...friend('Anna'), createdAt: '2026-12-01' },
      playerAchievements: [],
    });
    const change = vi.spyOn(FriendsService, 'change').mockResolvedValue(NOBODY);
    await open(<Friends />, { ...NOBODY, friends: [friend('Anna')] });

    act(() => button('Anna').click());
    await settle();
    act(() => button(texts.actions.remove).click());
    expect(change).not.toHaveBeenCalled();

    const confirm = [...document.querySelectorAll('button')].find(
      (b) => b.textContent === uk.common.delete,
    );
    act(() => must(confirm).click());
    await settle();
    expect(change).toHaveBeenCalledWith('remove', 'Anna');
  });

  it('offers in the head of a profile what fits the player', async () => {
    const change = vi
      .spyOn(FriendsService, 'change')
      .mockResolvedValueOnce({ ...NOBODY, outgoing: [friend('Olena')] })
      .mockResolvedValueOnce(NOBODY)
      .mockResolvedValueOnce({ ...NOBODY, friends: [friend('Olena')] });
    await open(<FriendButton userId="Olena" username="Olena" />, NOBODY);
    const toasts = () => store.getState().ui.toasts.map((x) => x.message);

    act(() => button(texts.actions.add).click());
    await settle();
    expect(toasts()).toEqual([texts.sent]);

    act(() => button(texts.actions.cancel).click());
    expect(change).toHaveBeenCalledTimes(1);
    const confirm = [...document.querySelectorAll('button')].find(
      (b) => b.textContent === texts.short.cancel,
    );
    act(() => must(confirm).click());
    await settle();
    expect(change).toHaveBeenLastCalledWith('remove', 'Olena');

    // The other player has asked in the meantime.
    act(() => button(texts.actions.add).click());
    await settle();
    expect(toasts()).toContain(texts.nowFriends.replace('{{name}}', 'Olena'));
    expect(button(texts.actions.remove)).toBeTruthy();
  });

  it('counts the requests in the menu', async () => {
    await open(<FriendsButton />, LISTS);
    expect(find('button').textContent).toBe(`${texts.title}1`);
  });
});

describe('messages of friends', () => {
  const Events = () => {
    useFriendEvents();
    const conversation = useAppSelector((s) => s.ui.conversation);
    return conversation && <Conversation friend={conversation} />;
  };
  const tell = (event: string, data?: unknown) =>
    act(() => socket.tell(event, data));
  const toasts = () => store.getState().ui.toasts.map((x) => x.message);
  const message = (id: string, senderId: string, text: string) => ({
    id,
    senderId,
    recipientId: senderId === 'me' ? 'Anna' : 'me',
    text,
    createdAt: '2026-12-29T10:00:00.000Z',
  });

  const start = async () => {
    store.dispatch(setUser({ id: 'me' } as never));
    store.dispatch(setConnectionStatus('online'));
    vi.spyOn(FriendsService, 'getAll').mockResolvedValue(LISTS);
    vi.spyOn(FriendsService, 'getMessages').mockResolvedValue([
      message('m1', 'Anna', 'Hello'),
    ]);
    await open(
      <>
        <FriendsButton />
        <Events />
      </>,
      LISTS,
    );
  };

  it('tells about a message and counts it until it is read', async () => {
    const markRead = vi
      .spyOn(FriendsService, 'markRead')
      .mockImplementation(() => {});
    await start();
    tell('dm:message', message('m2', 'Anna', 'Are you here?'));
    await settle();
    expect(toasts()).toEqual(['Anna: Are you here?']);
    // One request and one message.
    expect(find('button').textContent).toBe(`${texts.title}2`);

    act(() => {
      store.dispatch(openConversation({ id: 'Anna', username: 'Anna' }));
    });
    await settle();
    expect(markRead).toHaveBeenCalledWith('Anna');
    expect(find('button').textContent).toBe(`${texts.title}1`);

    tell('dm:message', message('m3', 'Anna', 'Good'));
    tell('dm:message', message('m4', 'me', 'Yes'));
    await settle();
    expect(find('[role="log"]').textContent).toContain('Good');
    expect(find('[role="log"]').textContent).toContain('Yes');
    expect(toasts()).toHaveLength(1);
    expect(find('button').textContent).toBe(`${texts.title}1`);
  });

  it('shows which of the own messages the friend has read', async () => {
    await start();
    vi.spyOn(FriendsService, 'getMessages').mockResolvedValue([
      message('m1', 'Anna', 'Hello'),
      message('m2', 'me', 'Hi'),
      message('m3', 'me', 'Are you here?'),
    ]);
    act(() => {
      store.dispatch(openConversation({ id: 'Anna', username: 'Anna' }));
    });
    await settle();
    const marks = () =>
      [...document.querySelectorAll('[role="log"] [role="img"]')].map((mark) =>
        mark.getAttribute('aria-label'),
      );
    expect(marks()).toEqual([texts.delivered, texts.delivered]);
    tell('dm:seen', { friendId: 'Anna', ids: ['m2'] });
    await settle();
    expect(marks()).toEqual([texts.read, texts.delivered]);
  });

  it('does not read a message while the page is hidden', async () => {
    const markRead = vi
      .spyOn(FriendsService, 'markRead')
      .mockImplementation(() => {});
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    await start();
    act(() => {
      store.dispatch(openConversation({ id: 'Anna', username: 'Anna' }));
    });
    tell('dm:message', message('m2', 'Anna', 'Are you here?'));
    await settle();
    expect(markRead).not.toHaveBeenCalled();

    hidden.mockReturnValue(false);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(markRead).toHaveBeenCalledWith('Anna');
  });

  it('closes the messages when the friendship is over', async () => {
    await start();
    act(() => {
      store.dispatch(openConversation({ id: 'Anna', username: 'Anna' }));
    });
    await settle();
    expect(document.querySelector('[role="dialog"]')).toBeTruthy();
    act(() => void client.setQueryData(FRIENDS_KEYS.lists, NOBODY));
    await settle();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('tells at once about a new request and a new friend', async () => {
    await start();
    expect(toasts()).toEqual([]);
    vi.spyOn(FriendsService, 'getAll').mockResolvedValue({
      ...LISTS,
      friends: [...LISTS.friends, friend('Dana')],
      incoming: [...LISTS.incoming, friend('Olena')],
      outgoing: [],
    });
    tell('friends:changed');
    await settle();
    expect(toasts()).toEqual([
      texts.wants.replace('{{name}}', 'Olena'),
      texts.nowFriends.replace('{{name}}', 'Dana'),
    ]);
  });
});

describe('beside a friend', () => {
  it('takes the player to an open lake only', async () => {
    store.dispatch(setConnectionStatus('online'));
    vi.spyOn(FriendsService, 'getOnline').mockResolvedValue({
      Anna: 'forest_lake',
      Bohdan: 'black_sea',
    });
    await open(<Friends />, LISTS);

    const boats = [...document.querySelectorAll('button')].filter((b) =>
      b.title.startsWith(texts.goTo.replace('{{lake}}', '')),
    );
    expect(boats).toHaveLength(1);
    act(() => boats[0].click());
    expect(store.getState().game.currentLakeId).toBe('forest_lake');
    expect(store.getState().ui.screen).toBe('game');
  });

  it('says why nobody is in the game when online is off', async () => {
    store.dispatch(updateSettings({ onlineMode: false }));
    await open(<Friends />, LISTS);
    expect(document.body.textContent).toContain(texts.onlineOff);
  });

  it('marks friends in the chat of a lake and hides the blocked', async () => {
    await open(<GameChat />, {
      ...LISTS,
      blocked: [friend('Zlo'), friend('Moder')],
    });
    act(() => {
      const users = ['Anna', 'Zlo', 'Stranger', 'Moder'];
      for (const [index, user] of users.entries()) {
        store.dispatch(
          addChatMessage({
            id: `msg_${index + 1}_${user}`,
            type: 'chat',
            user,
            userId: user,
            isModerator: user === 'Moder',
            text: `from ${user}`,
            timestamp: '2026-12-29T10:00:00.000Z',
          }),
        );
      }
    });
    act(() => button(uk.hud.chat.tabs.messages).click());
    const log = find('[role="log"]');
    expect(log.textContent).toContain('from Anna');
    expect(log.textContent).toContain('from Stranger');
    expect(log.textContent).toContain('from Moder');
    expect(log.textContent).not.toContain('Zlo');
    expect(log.querySelectorAll(`[title="${texts.yourFriend}"]`)).toHaveLength(
      1,
    );

    act(() => button(uk.hud.chat.tabs.friends).click());
    expect(document.body.textContent).toContain(
      texts.wants.replace('{{name}}', 'Hryts'),
    );
    act(() => button('Bohdan').click());
    expect(store.getState().ui.conversation?.id).toBe('Bohdan');
  });

  it('compares the catches and blocks after a question', async () => {
    vi.spyOn(FriendsService, 'getStats').mockResolvedValue([
      { totalCaught: 7, totalWeight: 9, records: { pike: 4.5 } } as never,
    ]);
    const change = vi
      .spyOn(FriendsService, 'change')
      .mockResolvedValue({ ...NOBODY, blocked: [friend('Anna')] });
    await open(<FriendPanel userId="Anna" username="Anna" />, LISTS);
    expect(find('table').textContent).toContain(uk.fish.pike.name);

    act(() => button(texts.block).click());
    expect(change).not.toHaveBeenCalled();
    act(() =>
      must(
        [...document.querySelectorAll('button')].find(
          (b) => b.textContent === texts.blockShort,
        ),
      ).click(),
    );
    await settle();
    expect(change).toHaveBeenCalledWith('block', 'Anna');
    expect(document.querySelector('table')).toBeNull();
  });
});

describe('own avatar', () => {
  const player = {
    user: { id: 'me', username: 'Petro', avatar: null, role: 'PLAYER' },
  } as unknown as IPlayerProfile;

  const pick = async (file: File) => {
    const input = find<HTMLInputElement>('input[type="file"]');
    Object.defineProperty(input, 'files', {
      value: [file],
      configurable: true,
    });
    act(() => void input.dispatchEvent(new Event('change', { bubbles: true })));
    await settle();
  };

  const PHOTO = new File([new Uint8Array(6 * 1024 * 1024)], 'photo');

  it.each([
    ['image/webp', 'image/webp'],
    // What Safari does when it is asked for WebP.
    ['image/png', 'image/jpeg'],
  ])('sends no PNG when the browser answers with %s', async (given, sent) => {
    vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(
      function (this: HTMLImageElement) {
        queueMicrotask(() => this.onload?.(new Event('load')));
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: () => {},
      drawImage: () => {},
    } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      (done, type) =>
        done(new Blob([], { type: type === 'image/webp' ? given : type })),
    );

    expect((await AvatarService.prepare(PHOTO)).type).toBe(sent);
  });

  it('takes a heavy photo without a type and sends the small one', async () => {
    const small = new Blob(['small'], { type: 'image/webp' });
    const prepare = vi.spyOn(AvatarService, 'prepare').mockResolvedValue(small);
    const upload = vi.spyOn(AvatarService, 'upload').mockResolvedValue('url');
    const update = vi
      .spyOn(PlayerService, 'updateProfile')
      .mockResolvedValue(player);
    renderApp(<ProfileEdit onClose={() => {}} />, { player });

    await pick(PHOTO);
    expect(prepare).toHaveBeenCalledWith(PHOTO);
    expect(document.querySelector('[role="alert"]')).toBeNull();

    act(() => button(uk.profile.save).click());
    await settle();
    expect(upload).toHaveBeenCalledWith(small);
    expect(update).toHaveBeenCalledWith({ username: 'Petro', avatar: 'url' });
  });

  it('says when the photo cannot be opened', async () => {
    vi.spyOn(AvatarService, 'prepare').mockRejectedValue(
      new Error('profile.avatarErrors.cannotOpen'),
    );
    renderApp(<ProfileEdit onClose={() => {}} />, { player });
    await pick(PHOTO);
    expect(find('[role="alert"]').textContent).toBe(
      uk.profile.avatarErrors.cannotOpen,
    );
  });
});
