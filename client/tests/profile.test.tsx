import { act } from 'react';
import { AxiosError } from 'axios';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  IOwnedGearItem,
  IPlayerProfile,
  WeatherType,
} from '@/common/types';
import { SHOP_GADGETS, SHOP_HOOKS, SHOP_RODS } from '@/common/configs/game';
import { getFishPrice } from '@/common/utils/fish.utils';
import { SessionSync } from '@/components/logic/SessionSync';
import { TimeManager } from '@/game/managers/TimeManager';
import { useGear } from '@/hooks/game/useGear';
import { useShop } from '@/hooks/game/useShop';
import { $mainApi } from '@/http/axios';
import {
  useBreakGearMutation,
  useCatchFishMutation,
} from '@/queries/game.queries';
import {
  useConsumeMutation,
  useDeleteMutation,
  useEquipMutation,
  useRepairMutation,
} from '@/queries/inventory.queries';
import { PLAYER_KEYS } from '@/queries/player.queries';
import { QUEST_KEYS } from '@/queries/quest.queries';
import { useBuyMutation, useSellMutation } from '@/queries/shop.queries';
import {
  clearPendingEquips,
  setCurrentLake,
  setLastWeatherUpdateHour,
  setWeatherForecast,
} from '@/store/slices/gameSlice';
import { updateSettings } from '@/store/slices/settingsSlice';
import { store } from '@/store/store';

import uk from '../public/locales/uk/translation.json';
import { must, render, settle, setUpPage } from './helpers';

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

// The real one asks a server for the texts.
vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

setUpPage();

/*
 * The profile changes at once, before the answer of the server. The server may
 * refuse, and then everything has to be as it was.
 */

const gear = (
  uid: string,
  itemType: IOwnedGearItem['itemType'],
  itemId: string,
  rest: Partial<IOwnedGearItem> = {},
): IOwnedGearItem => ({
  id: uid,
  uid,
  itemType,
  itemId,
  isBroken: false,
  ...rest,
});

const [floatRod, spinningRod] = ['float', 'spinning'].map(
  (category) => must(SHOP_RODS.find((r) => r.rodCategory === category)).id,
);
const [floatHook, lure] = ['float', 'spinning'].map(
  (type) => must(SHOP_HOOKS.find((h) => h.rigType === type)).id,
);

const createProfile = () =>
  ({
    id: 'p1',
    level: 1,
    xp: 90,
    money: 10_000,
    equippedRodUid: 'rod1',
    equippedReelUid: 'reel1',
    equippedLineUid: 'line1',
    equippedHookUid: 'hook1',
    hasEchoSounder: false,
    activeBait: 'worm',
    activeGroundbait: 'none',
    gearItems: [
      gear('rod1', 'rod', floatRod, { condition: 40 }),
      gear('rod2', 'rod', spinningRod, { condition: 100 }),
      gear('reel1', 'reel', 'reel_handmade', { condition: 80 }),
      gear('line1', 'line', 'line_mono', { meters: 300 }),
      gear('hook1', 'hook', floatHook, { condition: 100 }),
      gear('hook2', 'hook', floatHook, { condition: 100 }),
      gear('lure1', 'hook', lure, { condition: 100 }),
      gear('kit1', 'repair_kit' as never, 'repair_kit', { condition: 50 }),
    ],
    consumables: [
      { itemId: 'worm', itemType: 'bait', quantity: 2 },
      { itemId: 'maggot', itemType: 'bait', quantity: 1 },
    ],
    fishCatches: [
      { id: 'f1', speciesId: 'perch', weight: 1.2, isReleased: false },
      { id: 'f2', speciesId: 'pike', weight: 4, isReleased: true },
    ],
    lakeStats: [],
    playerQuests: [{ id: 'q-old' }],
    playerAchievements: [],
  }) as unknown as IPlayerProfile;

const hooks = {
  buy: useBuyMutation,
  sell: useSellMutation,
  equip: useEquipMutation,
  repair: useRepairMutation,
  consume: useConsumeMutation,
  remove: useDeleteMutation,
  catch: useCatchFishMutation,
  break: useBreakGearMutation,
};
type HookName = keyof typeof hooks;

let client: QueryClient;
let requests: { url?: string; body: unknown }[];
let answer: { resolve: (data: unknown) => void; reject: () => void };

const profile = () =>
  must(client.getQueryData<IPlayerProfile>(PLAYER_KEYS.profile()));

const show = (node: React.ReactNode) =>
  render(
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <MemoryRouter>{node}</MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );

/** Calls the hook in a component and gives what it returned the last time. */
const probe = <T,>(useValue: () => T) => {
  const seen = { current: undefined as T };
  const Probe = ({ onValue }: { onValue: (value: T) => void }) => {
    onValue(useValue());
    return null;
  };
  show(
    <Probe
      onValue={(value) => {
        seen.current = value;
      }}
    />,
  );
  return seen;
};

const start = async (name: HookName, variables?: unknown) => {
  const { current } = probe(
    hooks[name] as () => { mutate: (v: unknown) => void },
  );
  act(() => current.mutate(variables));
  await settle();
};
const succeed = async (data: unknown) => {
  answer.resolve(data);
  await settle();
};
const fail = async () => {
  answer.reject();
  await settle();
};

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(PLAYER_KEYS.profile(), createProfile());
  client.setQueryData(QUEST_KEYS.all, [{ id: 'q-old' }]);
  requests = [];
  $mainApi.defaults.adapter = (config) =>
    new Promise((resolve, reject) => {
      requests.push({
        url: config.url,
        body: config.data ? JSON.parse(config.data) : undefined,
      });
      answer = {
        resolve: (data) =>
          resolve({ data, status: 200, statusText: '', headers: {}, config }),
        reject: () =>
          reject(
            new AxiosError('failed', undefined, config, null, {
              status: 400,
              statusText: '',
              data: { message: 'errors.unknown' },
              headers: {},
              config,
            }),
          ),
      };
    });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  store.dispatch(setCurrentLake(null as never));
  store.dispatch(clearPendingEquips());
  vi.restoreAllMocks();
});

const CATCH = {
  speciesId: 'perch',
  speciesName: 'Perch',
  weight: 1,
  length: 20,
  lakeId: 'forest_lake',
  lakeName: 'Forest Lake',
  baitUsed: 'worm',
  method: 'float',
  isReleased: false,
};

/** What the player does, the request, and what is seen before the answer. */
const ACTIONS: {
  title: string;
  name: HookName;
  variables?: unknown;
  url: string;
  expected: (before: IPlayerProfile) => Record<string, unknown>;
}[] = [
  {
    title: 'buys bait they have',
    name: 'buy',
    variables: { itemId: 'worm', itemType: 'bait', quantity: 5 },
    url: '/shop/buy',
    expected: ({ consumables }) => ({
      consumables: [{ ...consumables[0], quantity: 7 }, consumables[1]],
    }),
  },
  {
    title: 'buys bait they did not have',
    name: 'buy',
    variables: { itemId: 'corn', itemType: 'bait', quantity: 3 },
    url: '/shop/buy',
    expected: ({ consumables }) => ({
      consumables: [
        ...consumables,
        { itemId: 'corn', itemType: 'bait', quantity: 3 },
      ],
    }),
  },
  {
    title: 'buys the echo sounder',
    name: 'buy',
    variables: { itemId: 'echo_sounder', itemType: 'gadget', quantity: 1 },
    url: '/shop/buy',
    expected: ({ gearItems }) => ({ hasEchoSounder: true, gearItems }),
  },
  {
    title: 'buys two lines',
    name: 'buy',
    variables: { itemId: 'line_mono', itemType: 'line', quantity: 2 },
    url: '/shop/buy',
    expected: ({ gearItems }) => ({
      gearItems: [
        ...gearItems,
        ...[0, 1].map(() =>
          expect.objectContaining({ itemId: 'line_mono', meters: 300 }),
        ),
      ],
    }),
  },
  {
    title: 'sells the fish that is in the keepnet',
    name: 'sell',
    url: '/shop/sell',
    expected: ({ money, fishCatches }) => ({
      money: money + getFishPrice(fishCatches[0]),
      fishCatches: [fishCatches[1]],
    }),
  },
  {
    title: 'repairs the rod',
    name: 'repair',
    variables: { kitUid: 'kit1', targetUid: 'rod1', targetType: 'rod' },
    url: '/inventory/repair',
    expected: ({ gearItems }) => ({
      gearItems: gearItems.map((g) =>
        g.uid === 'rod1'
          ? { ...g, condition: 90 }
          : g.uid === 'kit1'
            ? { ...g, condition: 0 }
            : g,
      ),
    }),
  },
  {
    title: 'uses one of two worms',
    name: 'consume',
    variables: { itemId: 'worm', itemType: 'bait' },
    url: '/inventory/consume',
    expected: ({ consumables }) => ({
      consumables: [{ ...consumables[0], quantity: 1 }, consumables[1]],
    }),
  },
  {
    title: 'uses the last maggot',
    name: 'consume',
    variables: { itemId: 'maggot', itemType: 'bait', quantity: 1 },
    url: '/inventory/consume',
    expected: ({ consumables }) => ({ consumables: [consumables[0]] }),
  },
  {
    title: 'throws away the hook in use',
    name: 'remove',
    variables: { uid: 'hook1' },
    url: '/inventory/delete',
    expected: ({ gearItems }) => ({
      gearItems: gearItems.filter(({ uid }) => uid !== 'hook1'),
      equippedHookUid: null,
      equippedRodUid: 'rod1',
    }),
  },
  {
    title: 'changes the rod and the bait',
    name: 'equip',
    variables: {
      equips: [
        { targetType: 'rod', uid: 'rod2' },
        { targetType: 'hook', uid: null },
        { targetType: 'bait', targetId: 'maggot' },
        { targetType: 'groundbait', targetId: 'vanillin' },
      ],
    },
    url: '/inventory/equip',
    expected: () => ({
      equippedRodUid: 'rod2',
      equippedReelUid: 'reel1',
      equippedHookUid: null,
      activeBait: 'maggot',
      activeGroundbait: 'vanillin',
    }),
  },
  {
    title: 'keeps a fish',
    name: 'catch',
    variables: CATCH,
    url: '/game/catch',
    expected: ({ consumables, fishCatches }) => ({
      level: 2,
      consumables: [{ ...consumables[0], quantity: 1 }, consumables[1]],
      fishCatches: [
        ...fishCatches,
        expect.objectContaining({ speciesId: 'perch', isReleased: false }),
      ],
    }),
  },
  {
    title: 'catches with a lure, which is not used up',
    name: 'catch',
    variables: { ...CATCH, baitUsed: lure, method: 'spinning' },
    url: '/game/catch',
    expected: ({ consumables }) => ({ consumables }),
  },
  {
    title: 'breaks the rod',
    name: 'break',
    variables: { type: 'rod', baitId: 'maggot' },
    url: '/game/break',
    expected: ({ consumables, gearItems }) => ({
      equippedRodUid: null,
      equippedReelUid: 'reel1',
      gearItems: gearItems.map((g) =>
        g.uid === 'rod1' ? { ...g, isBroken: true, condition: 0 } : g,
      ),
      consumables: [consumables[0], { ...consumables[1], quantity: 0 }],
    }),
  },
  {
    title: 'breaks the reel',
    name: 'break',
    variables: { type: 'reel' },
    url: '/game/break',
    expected: ({ consumables, gearItems }) => ({
      equippedReelUid: null,
      gearItems: gearItems.map((g) =>
        g.uid === 'reel1' ? { ...g, isBroken: true, condition: 0 } : g,
      ),
      consumables,
    }),
  },
  {
    title: 'loses the hook',
    name: 'break',
    variables: { type: 'hook', baitId: 'worm' },
    url: '/game/break',
    expected: ({ gearItems }) => ({ equippedHookUid: null, gearItems }),
  },
];

describe.each(ACTIONS)('the player $title', (action) => {
  const { name, variables, url, expected } = action;

  it('sees it at once, and loses nothing when the server refuses', async () => {
    const before = createProfile();
    await start(name, variables);
    expect(requests.map((r) => r.url)).toEqual([url]);
    expect(profile()).toMatchObject(expected(before));

    await fail();
    expect(profile()).toEqual(before);
  });

  it('gets what the server knows', async () => {
    await start(name, variables);
    await succeed({
      ...createProfile(),
      money: 777,
      playerQuests: [{ id: 'q-new' }],
    });
    expect(profile().money).toBe(777);
    expect(client.getQueryData(QUEST_KEYS.all)).toEqual([{ id: 'q-new' }]);
  });
});

describe('the gear in use after an answer of the server', () => {
  const answerWith = { equippedRodUid: null, activeBait: 'corn' };

  it('stays as the player has it: the change may be on its way', async () => {
    await start('sell');
    await succeed({ ...createProfile(), ...answerWith });
    expect(profile()).toMatchObject({
      equippedRodUid: 'rod1',
      activeBait: 'worm',
    });
  });

  it('is as the server says when it was asked about the gear', async () => {
    await start('equip', { targetType: 'bait', targetId: 'maggot' });
    await succeed({ ...createProfile(), ...answerWith });
    expect(profile()).toMatchObject(answerWith);
  });

  it('is asked for again when the server refuses the change', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    await start('equip', { targetType: 'bait', targetId: 'maggot' });
    await fail();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: PLAYER_KEYS.profile(),
    });
  });
});

describe('at the lake', () => {
  beforeEach(() => {
    store.dispatch(setCurrentLake('forest_lake'));
  });

  it('changes of the gear wait and go before the catch', async () => {
    await start('equip', { targetType: 'bait', targetId: 'maggot' });
    expect(requests).toEqual([]);
    expect(profile().activeBait).toBe('maggot');

    await start('catch', CATCH);
    expect(requests).toEqual([
      {
        url: '/inventory/equip',
        body: { equips: [{ targetType: 'bait', targetId: 'maggot' }] },
      },
    ]);
    await succeed(createProfile());
    expect(requests.at(-1)?.url).toBe('/game/catch');
  });

  it('a change that did not get through waits for the next time', async () => {
    await start('equip', { targetType: 'bait', targetId: 'maggot' });
    await start('break', { type: 'hook' });
    await fail();
    expect(requests.at(-1)?.url).toBe('/game/break');
    expect(store.getState().game.pendingEquips).toHaveLength(1);
  });
});

describe('the shop', () => {
  const toasts = () => store.getState().ui.toasts.map((toast) => toast.message);
  const kit = must(SHOP_GADGETS.find(({ id }) => id === 'repair_kit'));
  const sounder = must(SHOP_GADGETS.find(({ id }) => id === 'echo_sounder'));
  const rod = must(SHOP_RODS.find(({ price }) => price > 0));

  type ShopType = ReturnType<typeof useShop>;
  const BUYS: [string, (shop: ShopType) => void, object, string][] = [
    [
      'bait',
      (shop) => shop.handleBuyBait('worm'),
      { itemId: 'worm', itemType: 'bait', quantity: 5 },
      uk.baits.worm.name,
    ],
    [
      'groundbait',
      (shop) => shop.handleBuyGroundbait('vanillin'),
      { itemId: 'vanillin', itemType: 'groundbait', quantity: 5 },
      uk.groundbaits.vanillin.name,
    ],
    [
      'a rod',
      (shop) => shop.handleBuyGear('rod', rod),
      { itemId: rod.id, itemType: 'rod', quantity: 1 },
      (uk.gear_items as Record<string, { name: string }>)[rod.id].name,
    ],
    [
      'a repair kit',
      (shop) => shop.handleBuyGadget(kit),
      { itemId: 'repair_kit', itemType: 'repair_kit', quantity: 1 },
      uk.gear_items.repair_kit.name,
    ],
    [
      'the echo sounder',
      (shop) => shop.handleBuyGadget(sounder),
      { itemId: 'echo_sounder', itemType: 'gadget', quantity: 1 },
      uk.gear_items.echo_sounder.name,
    ],
  ];

  it.each(BUYS)('sells %s after a question', async (_, buy, body, name) => {
    const shop = probe(useShop);
    act(() => buy(shop.current));
    expect(shop.current.modal).toMatchObject({ isOpen: true });
    expect(shop.current.modal.message).toContain(name);
    expect(shop.current.modal.price).toBeGreaterThan(0);
    expect(requests).toEqual([]);

    act(() => void shop.current.modal.onConfirm());
    await settle();
    expect(shop.current.modal.isOpen).toBe(false);
    expect(requests).toEqual([{ url: '/shop/buy', body }]);

    await succeed(createProfile());
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toContain(name);
  });

  it.each(BUYS)('does not sell %s to the poor', (_, buy) => {
    client.setQueryData(PLAYER_KEYS.profile(), {
      ...createProfile(),
      money: 0,
    });
    const shop = probe(useShop);
    act(() => buy(shop.current));
    expect(shop.current.modal.isOpen).toBe(false);
    expect(toasts()).toEqual([uk.shop.notEnoughMoney]);
  });

  it('does not sell a second echo sounder', () => {
    client.setQueryData(PLAYER_KEYS.profile(), {
      ...createProfile(),
      hasEchoSounder: true,
    });
    const shop = probe(useShop);
    act(() => shop.current.handleBuyGadget(sounder));
    expect(toasts()).toEqual([uk.shop.alreadyOwned]);
  });

  it('knows how much of everything the player has', () => {
    const { current } = probe(useShop);
    expect(current.baitCounts).toEqual({ worm: 2, maggot: 1 });
    expect(current.groundbaitCounts).toEqual({});
    expect(current.getOwnedCount('bait', 'worm')).toBe(2);
    expect(current.getOwnedCount('hook', floatHook)).toBe(2);
    expect(current.getOwnedCount('gadget', 'repair_kit')).toBe(1);
    expect(current.getOwnedCount('gadget', 'echo_sounder')).toBe(0);
  });
});

describe('the tackle box', () => {
  const leave = async () => {
    show(null);
    await settle();
  };

  it('puts the same things together and leaves the worn ones apart', () => {
    const { current } = probe(useGear);
    expect(current.getHookInstances()).toEqual([
      expect.objectContaining({ id: floatHook, uid: 'hook1', count: 2 }),
    ]);
    expect(current.getLineInstances()).toEqual([
      expect.objectContaining({ id: 'line_mono', uid: 'line1', count: 1 }),
    ]);
    expect(current.getRodInstances().map(({ uid }) => uid)).toEqual([
      'rod1',
      'rod2',
    ]);
    expect(current.getRepairableItems().map(({ uid }) => uid)).toEqual([
      'rod1',
      'reel1',
    ]);
    expect(current.getOwnedBaits().map(({ id }) => id)).toEqual([
      'worm',
      'maggot',
    ]);
  });

  it('sends the changes together when the player leaves', async () => {
    const box = probe(useGear);
    act(() => box.current.handleEquip('bait', { id: 'maggot' } as never));
    act(() =>
      box.current.handleEquip('groundbait', { id: 'vanillin' } as never),
    );
    await settle();
    expect(profile()).toMatchObject({
      activeBait: 'maggot',
      activeGroundbait: 'vanillin',
    });
    expect(requests).toEqual([]);

    await leave();
    expect(requests).toEqual([
      {
        url: '/inventory/equip',
        body: {
          equips: [
            { targetType: 'bait', targetId: 'maggot' },
            { targetType: 'groundbait', targetId: 'vanillin' },
          ],
        },
      },
    ]);
  });

  it('gives a lure to a spinning rod', async () => {
    const box = probe(useGear);
    act(() =>
      box.current.handleEquip('rod', { id: spinningRod } as never, 'rod2'),
    );
    await settle();
    expect(profile()).toMatchObject({
      equippedRodUid: 'rod2',
      equippedHookUid: 'lure1',
      activeBait: lure,
    });

    act(() =>
      box.current.handleEquip('rod', { id: floatRod } as never, 'rod1'),
    );
    await settle();
    expect(profile()).toMatchObject({
      equippedRodUid: 'rod1',
      equippedHookUid: 'hook1',
      activeBait: 'worm',
    });
  });

  it('keeps the changes in the queue at the lake', async () => {
    store.dispatch(setCurrentLake('forest_lake'));
    const box = probe(useGear);
    act(() =>
      box.current.handleEquip('groundbait', { id: 'vanillin' } as never),
    );
    act(() =>
      box.current.handleEquip('hook', { id: floatHook } as never, 'hook2'),
    );
    await settle();
    expect(store.getState().game.pendingEquips).toEqual([
      { targetType: 'groundbait', targetId: 'vanillin' },
      { targetType: 'hook', uid: 'hook2' },
    ]);
    await leave();
    expect(requests).toEqual([]);
  });
});

describe('the weather of the session', () => {
  const HOURS = 24;
  const forecast = Array.from(
    { length: HOURS },
    (_, i): WeatherType => (['clear', 'cloudy', 'rain'] as const)[i % 3],
  );
  const game = () => store.getState().game;

  const open = (saved: object | null, hour: number) => {
    TimeManager.setGameTime(hour);
    if (saved) {
      localStorage.setItem('fishing_session_data', JSON.stringify(saved));
    }
    show(<SessionSync />);
  };

  beforeEach(() => {
    store.dispatch(setWeatherForecast([]));
    store.dispatch(setLastWeatherUpdateHour(null as never));
  });

  it('is made up for a new player', () => {
    open(null, 9);
    expect(game().weatherForecast).toHaveLength(HOURS);
    expect(game().lastWeatherUpdateHour).toBe(9);
  });

  it.each([
    ['some hours later', 5, 8, 3],
    ['past midnight', 22, 1, 3],
    ['in the same hour', 8, 8, 0],
  ])('goes on from where it was: %s', (_, last, now, passed) => {
    open({ weatherForecast: forecast, lastWeatherUpdateHour: last }, now);
    expect(game().weatherForecast).toHaveLength(HOURS);
    expect(game().weatherForecast.slice(0, HOURS - passed)).toEqual(
      forecast.slice(passed),
    );
    expect(game().lastWeatherUpdateHour).toBe(now);
  });

  it('changes while the player is here', () => {
    store.dispatch(updateSettings({ onlineMode: false }));
    vi.useFakeTimers();
    open({ weatherForecast: forecast, lastWeatherUpdateHour: 8 }, 8);
    TimeManager.setGameTime(10);
    act(() => void vi.advanceTimersByTime(1000));
    expect(game().weatherForecast.slice(0, HOURS - 2)).toEqual(
      forecast.slice(2),
    );
    expect(game().lastWeatherUpdateHour).toBe(10);
    vi.useRealTimers();
  });
});

describe('the sockets', () => {
  /** The functions of the module with fake sockets under them. */
  const open = async () => {
    const calls: string[] = [];
    const io = vi.fn((url: string) => {
      const name = must(url.split('/').at(-1));
      const socket = {
        connected: false,
        auth: undefined as unknown,
        connect: () => {
          calls.push(`${name} on`);
          socket.connected = true;
        },
        disconnect: () => {
          calls.push(`${name} off`);
          socket.connected = false;
        },
      };
      return socket;
    });
    vi.resetModules();
    vi.doMock('socket.io-client', () => ({ io }));
    const service = await import('@/services/socket.service');
    vi.doUnmock('socket.io-client');
    return { calls, io, service };
  };

  it('are made once and only when they are needed', async () => {
    const { io, service } = await open();
    service.disconnectAll();
    expect(io).not.toHaveBeenCalled();
    expect(service.getChatSocket()).toBe(service.getChatSocket());
    expect(io).toHaveBeenCalledOnce();
    expect(io.mock.calls[0]).toEqual([
      expect.stringMatching(/\/chat$/),
      expect.objectContaining({ autoConnect: false, withCredentials: true }),
    ]);
  });

  it('take the token and do not connect twice', async () => {
    const { calls, service } = await open();
    service.connectGame('token1');
    service.connectGame('token2');
    expect(calls).toEqual(['game on']);
    expect(service.getGameSocket().auth).toEqual({ token: 'token2' });
    service.connectGame();
    expect(service.getGameSocket().auth).toEqual({});
  });

  it('are all dropped before the first one connects again', async () => {
    const { calls, service } = await open();
    service.connectStatus();
    service.connectChat();
    calls.length = 0;
    service.reconnectSocketsWithFreshAuth();
    expect(calls).toEqual(['status off', 'chat off', 'status on', 'chat on']);
  });
});
