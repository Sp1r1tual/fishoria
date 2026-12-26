import { act } from 'react';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IGearAction, IPlayerProfile } from '@/common/types';
import { useGear } from '@/hooks/game/useGear';
import { flushPendingEquips } from '@/queries/inventory.queries';
import { InventoryService } from '@/services/inventory.service';
import {
  addPendingEquips,
  clearPendingEquips,
  setCurrentLake,
} from '@/store/slices/gameSlice';
import { store } from '@/store/store';

import { must, renderApp, setUpPage } from './helpers';

vi.mock('@/services/inventory.service', () => ({
  InventoryService: { equip: vi.fn(), deleteGear: vi.fn() },
}));
vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

setUpPage();

const rod = (uid: string, itemId: string) => ({
  uid,
  itemId,
  itemType: 'rod',
  condition: 100,
  isBroken: false,
});

const createPlayer = () =>
  ({
    activeBait: 'worm',
    activeGroundbait: 'none',
    equippedRodUid: 'old',
    equippedReelUid: null,
    equippedLineUid: null,
    equippedHookUid: null,
    gearItems: [
      rod('old', 'rod_starter'),
      rod('tried', 'rod_basic'),
      rod('new', 'rod_amateur'),
    ],
    consumables: [],
    fishCatches: [],
  }) as unknown as IPlayerProfile;

const rejection = (status: number) =>
  new AxiosError('', '', undefined, null, { status } as AxiosResponse);

/** Like the real one, it refuses a whole batch that names an unknown item. */
const startServer = () => {
  const profile = createPlayer();

  vi.mocked(InventoryService.equip).mockImplementation(async (payload) => {
    const { equips } = payload as { equips: IGearAction[] };
    for (const { uid } of equips) {
      if (uid && !profile.gearItems.some((g) => g.uid === uid)) {
        throw rejection(400);
      }
    }
    for (const { targetType, uid } of equips) {
      if (targetType === 'rod') profile.equippedRodUid = uid ?? null;
    }
    return structuredClone(profile);
  });
  vi.mocked(InventoryService.deleteGear).mockImplementation(async ({ uid }) => {
    profile.gearItems = profile.gearItems.filter((g) => g.uid !== uid);
    if (profile.equippedRodUid === uid) profile.equippedRodUid = null;
    return structuredClone(profile);
  });
  return profile;
};

const setUpGear = () => {
  const page = {} as { gear: ReturnType<typeof useGear> };
  const Probe = () => {
    page.gear = useGear();
    return null;
  };
  renderApp(<Probe />, { player: createPlayer() });

  const run = (action: () => unknown) =>
    act(async () => {
      await action();
      await new Promise((resolve) => setTimeout(resolve));
    });
  return {
    page,
    putOn: (uid: string) =>
      run(() => {
        const item = must(createPlayer().gearItems.find((g) => g.uid === uid));
        page.gear.handleEquip(
          'rod',
          { ...item, id: item.itemId } as never,
          uid,
        );
      }),
    remove: async (uid: string) => {
      await run(() => page.gear.setItemToDelete({ uid } as never));
      await run(() => page.gear.confirmDelete());
    },
    leave: () => run(() => page.gear.handleBack(() => {})),
  };
};

describe.each([
  ['on a lake', 'forest_lake'],
  ['in the menu', null],
])('deleting gear %s', (_name, lakeId) => {
  beforeEach(() => {
    store.dispatch(setCurrentLake(lakeId));
  });
  afterEach(() => {
    store.dispatch(clearPendingEquips());
    store.dispatch(setCurrentLake(null));
  });

  const sendRest = async (leave: () => Promise<void>) => {
    if (lakeId) await flushPendingEquips({ keepOnFailure: true });
    else await leave();
  };

  it('keeps the rod chosen after the deleted one', async () => {
    const server = startServer();
    const { page, putOn, remove, leave } = setUpGear();
    await putOn('tried');
    await putOn('new');
    await remove('tried');
    await sendRest(leave);

    expect(server.gearItems.map((g) => g.uid)).toEqual(['old', 'new']);
    expect(server.equippedRodUid).toBe('new');
    expect(page.gear.player?.equippedRodUid).toBe('new');
  });

  it('shows what the server has when the rod in use is deleted', async () => {
    const server = startServer();
    const { page, putOn, remove, leave } = setUpGear();
    await putOn('tried');
    await remove('tried');
    await sendRest(leave);

    expect(server.equippedRodUid).toBeNull();
    expect(page.gear.player?.equippedRodUid).toBeNull();
  });
});

describe('queue of gear changes', () => {
  afterEach(() => {
    store.dispatch(clearPendingEquips());
  });

  it.each([
    ['drops a batch the server has rejected', 400, 0],
    ['keeps a batch the server could not take', 503, 1],
  ])('%s', async (_name, status, left) => {
    vi.mocked(InventoryService.equip).mockRejectedValue(rejection(status));
    store.dispatch(addPendingEquips([{ targetType: 'rod', uid: 'gone' }]));

    await expect(flushPendingEquips({ keepOnFailure: true })).rejects.toThrow();
    expect(store.getState().game.pendingEquips).toHaveLength(left);
  });
});
