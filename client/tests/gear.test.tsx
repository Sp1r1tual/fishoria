import { act } from 'react';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IGearAction, IPlayerProfile } from '@/common/types';
import { Gear } from '@/components/Gear/Gear';
import { getEquips } from '@/common/utils/gear.util';
import { useGear } from '@/hooks/game/useGear';
import { flushPendingEquips } from '@/queries/inventory.queries';
import { InventoryService } from '@/services/inventory.service';
import {
  addPendingEquips,
  clearPendingEquips,
  setCurrentLake,
} from '@/store/slices/gameSlice';
import { store } from '@/store/store';

import uk from '../public/locales/uk/translation.json';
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

describe('taking a rod', () => {
  const item = (itemId: string, itemType: string) => ({
    uid: itemId,
    id: itemId,
    itemId,
    itemType,
  });
  const owner = (rest: object) =>
    ({
      ...createPlayer(),
      consumables: [{ itemId: 'corn', itemType: 'bait', quantity: 3 }],
      gearItems: [item('lure_spoon', 'hook'), item('hook_iron', 'hook')],
      ...rest,
    }) as never;

  it('puts a lure on a spinning one', () => {
    expect(getEquips(owner({}), 'rod', 'rod_spinning_basic', 'new')).toEqual([
      { targetType: 'rod', uid: 'new' },
      { targetType: 'hook', uid: 'lure_spoon' },
      { targetType: 'bait', targetId: 'lure_spoon' },
    ]);
  });

  it('puts a hook and a bait on a classic one after a lure', () => {
    const player = owner({ activeBait: 'lure_spoon' });
    expect(getEquips(player, 'rod', 'rod_basic', 'new')).toEqual([
      { targetType: 'rod', uid: 'new' },
      { targetType: 'hook', uid: 'hook_iron' },
      { targetType: 'bait', targetId: 'corn' },
    ]);
  });
});

describe('what the page says about the tackle', () => {
  const item = (itemId: string, itemType: string, rest: object = {}) => ({
    uid: itemId,
    id: itemId,
    itemId,
    itemType,
    condition: 100,
    ...rest,
  });
  const PARTS = [
    item('rod_pro', 'rod'),
    item('reel_amateur', 'reel'),
    item('line_thread', 'line', { meters: 300 }),
    item('hook_iron', 'hook'),
  ];
  const show = (gearItems: object[], rest: object = {}) => {
    renderApp(<Gear />, {
      player: {
        ...createPlayer(),
        gearItems,
        consumables: [],
        equippedRodUid: 'rod_pro',
        equippedReelUid: 'reel_amateur',
        equippedLineUid: 'line_thread',
        equippedHookUid: 'hook_iron',
        ...rest,
      } as never,
    });
    return document.body.textContent ?? '';
  };

  it('names the weakest part', () => {
    const text = show(PARTS);
    expect(text).toContain(uk.gear.holds.replace('{{value}}', '3'));
    expect(text).toContain(
      uk.gear.weakest.replace('{{name}}', uk.gear_items.line_thread.name),
    );
  });

  it('names what is not chosen', () => {
    expect(show(PARTS, { equippedReelUid: null })).toContain(
      uk.gear.lacks.replace('{{names}}', uk.gear.reel.toLowerCase()),
    );
  });

  it('has the echo sounder and tells about the hidden lures', () => {
    const lure = item('lure_spoon', 'hook');
    const text = show([...PARTS, lure], { hasEchoSounder: true });
    expect(text).toContain(uk.gear_items.echo_sounder.name);
    expect(text).toContain(uk.gear.hiddenLures.replace('{{value}}', '1'));
  });

  const broken = item('rod_basic', 'rod', { condition: 0, isBroken: true });

  it('says what a broken rod needs', () => {
    expect(show([...PARTS, broken])).toContain(uk.gear.needsKit);
  });

  it('mends a broken rod where it is, if there is a kit', () => {
    const text = show([...PARTS, broken, item('repair_kit', 'repair_kit')]);
    expect(text).not.toContain(uk.gear.needsKit);
    // On the rod and on the kit itself.
    expect(text.split(uk.gear.repair)).toHaveLength(3);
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
