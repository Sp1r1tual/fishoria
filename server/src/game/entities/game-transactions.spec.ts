import type { PlayerProfile } from '@prisma/client';

import { AchievementEntity } from '../../achievements/entities/achievement.entity';
import { PlayerEntity } from '../../player/entities/player.entity';
import { QuestEntity } from '../../quest/entities/quest.entity';
import type { BreakDto } from '../dto/break-gear.dto';
import { GameEntity, type VerifiedCatch } from './game.entity';

type Row = Record<string, unknown>;
type Deps = ConstructorParameters<typeof GameEntity>;

const isObject = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !(value instanceof Date);

const isMatch = (row: Row, where: Row): boolean =>
  Object.entries(where).every(([key, wanted]) => {
    if (!isObject(wanted)) return row[key] === wanted;
    // The name of a compound key, such as `profileId_lakeId`.
    if (!(key in row)) return isMatch(row, wanted);
    const value = row[key] as number;
    return Object.entries(wanted).every(([operator, limit]) => {
      if (operator === 'not') return value !== limit;
      if (operator === 'gt') return value > (limit as number);
      if (operator === 'gte') return value >= (limit as number);
      return value < (limit as number);
    });
  });

/** As much of Prisma as the transactions of the game need. */
const createTable = (rows: Row[]) => {
  const find = ({ where }: { where: Row }) =>
    rows.filter((row) => isMatch(row, where));
  const change = (row: Row, data: Row) => {
    for (const [key, value] of Object.entries(data)) {
      const { increment, decrement } = isObject(value)
        ? (value as { increment?: number; decrement?: number })
        : {};
      row[key] =
        increment !== undefined || decrement !== undefined
          ? (row[key] as number) + (increment ?? 0) - (decrement ?? 0)
          : value;
    }
  };
  const copy = (row?: Row) => Promise.resolve(row ? { ...row } : null);
  const drop = (gone: Row[]) => {
    for (const row of gone) rows.splice(rows.indexOf(row), 1);
  };

  return {
    findUnique: (query: { where: Row }) => copy(find(query)[0]),
    findFirst: (query: { where: Row }) => copy(find(query)[0]),
    findMany: (query: { where: Row }) => Promise.resolve(find(query)),
    create: ({ data }: { data: Row }) => {
      rows.push({ ...data });
      return copy(data);
    },
    update: ({ where, data }: { where: Row; data: Row }) => {
      const [row] = find({ where });
      if (!row) throw new Error('No such row');
      change(row, data);
      return copy(row);
    },
    updateMany: ({ where, data }: { where: Row; data: Row }) => {
      find({ where }).forEach((row) => change(row, data));
      return Promise.resolve();
    },
    upsert: (query: { where: Row; create: Row; update: Row }) => {
      const [row] = find(query);
      if (row) change(row, query.update);
      else rows.push({ ...query.create });
      return Promise.resolve();
    },
    delete: ({ where }: { where: Row }) => {
      drop(find({ where }).slice(0, 1));
      return Promise.resolve();
    },
    deleteMany: ({ where }: { where: Row }) => {
      drop(find({ where }));
      return Promise.resolve();
    },
  };
};

const gear = (uid: string, itemType: string, extra: Row = {}): Row => ({
  uid,
  profileId: 'profile',
  itemType,
  itemId: `${itemType}_item`,
  condition: null,
  meters: null,
  isBroken: false,
  ...extra,
});

const setup = ({
  gearItems = [],
  quests = [],
  stats = [],
}: { gearItems?: Row[]; quests?: Row[]; stats?: Row[] } = {}) => {
  const profile: Row = {
    id: 'profile',
    level: 1,
    xp: 0,
    equippedRodUid: 'rod',
    equippedReelUid: 'reel',
    equippedLineUid: 'line',
    equippedHookUid: 'hook',
  };
  const db = {
    playerProfile: [profile],
    gearItem: [
      gear('rod', 'rod', { condition: 50 }),
      gear('reel', 'reel', { condition: 50 }),
      gear('line', 'line', { meters: 100 }),
      gear('hook', 'hook'),
      ...gearItems,
    ],
    consumableItem: [
      {
        id: 'worms',
        profileId: 'profile',
        itemId: 'worm',
        itemType: 'bait',
        quantity: 2,
      },
    ] as Row[],
    fishCatch: [] as Row[],
    lakeStatistic: stats,
    playerQuest: quests,
    achievement: ['reckless', 'sportsman_fisher', 'on_the_edge'].map(
      (code) => ({ id: `id_${code}`, code }),
    ) as Row[],
    playerAchievement: [] as Row[],
  };

  const client: Row = { $executeRaw: () => Promise.resolve(1) };
  for (const [name, rows] of Object.entries(db)) {
    client[name] = createTable(rows);
  }
  client.$transaction = (run: (tx: unknown) => Promise<unknown>) => run(client);

  const prisma = client as unknown as Deps[0];
  const entity = new GameEntity(
    prisma,
    new QuestEntity(prisma),
    new AchievementEntity(prisma),
    new PlayerEntity(prisma),
  );
  const owner = { id: 'profile' } as PlayerProfile;

  return {
    db,
    profile,
    findGear: (uid: string) => db.gearItem.find((item) => item.uid === uid),
    getAwards: () =>
      db.playerAchievement.map(({ achievementId }) => achievementId),
    breakGear: (body: BreakDto) => entity.executeBreakGearTx(owner, body),
    catchFish: (body: Partial<VerifiedCatch> = {}, xpGain = 10) =>
      entity.executeCatchFishTx(
        owner,
        {
          speciesId: 'carp',
          weight: 3,
          lakeId: 'pond',
          baitUsed: 'worm',
          method: 'float',
          isTrash: false,
          isTrophy: false,
          isReleased: false,
          rodDamage: 0,
          reelDamage: 0,
          ...body,
        } as VerifiedCatch,
        xpGain,
      ),
  };
};

describe('GameEntity.executeBreakGearTx', () => {
  it.each([
    ['rod', 'equippedRodUid'],
    ['reel', 'equippedReelUid'],
  ] as const)('breaks the %s and puts it away', async (type, field) => {
    const { breakGear, findGear, profile, getAwards } = setup();
    await breakGear({ type, rodDamage: 5, reelDamage: 5 });

    const other = type === 'rod' ? 'reel' : 'rod';
    expect(findGear(type)).toMatchObject({ condition: 0, isBroken: true });
    expect(findGear(other)).toMatchObject({ condition: 45, isBroken: false });
    expect(profile[field]).toBeNull();
    expect(getAwards()).toEqual(['id_reckless']);
  });

  it('takes the hook, the bait and the lost metres with the line', async () => {
    const { breakGear, findGear, profile, db, getAwards } = setup();
    await breakGear({ type: 'line', baitId: 'worm', lostMeters: 30 });

    expect(findGear('hook')).toBeUndefined();
    expect(profile.equippedHookUid).toBeNull();
    expect(findGear('line')).toMatchObject({ meters: 70 });
    expect(profile.equippedLineUid).toBe('line');
    expect(db.consumableItem[0].quantity).toBe(1);
    expect(getAwards()).toEqual(['id_reckless']);
  });

  it('throws away a line that is too short', async () => {
    const { breakGear, findGear, profile } = setup();
    await breakGear({ type: 'line', lostMeters: 91 });
    expect(findGear('line')).toBeUndefined();
    expect(profile.equippedLineUid).toBeNull();
  });

  it('puts on the next hook of the same kind', async () => {
    const { breakGear, profile, findGear } = setup({
      gearItems: [
        gear('other', 'hook', { itemId: 'another_item' }),
        gear('spare', 'hook'),
      ],
    });
    await breakGear({ type: 'hook', baitId: 'worm' });
    expect(profile.equippedHookUid).toBe('spare');
    expect(findGear('line')).toMatchObject({ meters: 100 });
  });

  it('only wears the tackle when the bait is lost', async () => {
    const { breakGear, findGear, profile, db, getAwards } = setup();
    await breakGear({
      type: 'bait',
      baitId: 'worm',
      rodDamage: 10,
      reelDamage: 60,
    });

    expect(findGear('rod')).toMatchObject({ condition: 40, isBroken: false });
    expect(findGear('reel')).toMatchObject({ condition: 0, isBroken: true });
    expect(profile).toMatchObject({
      equippedRodUid: 'rod',
      equippedReelUid: null,
      equippedHookUid: 'hook',
    });
    expect(db.consumableItem[0].quantity).toBe(1);
    expect(getAwards()).toEqual([]);
  });

  it('gives an achievement once', async () => {
    const { breakGear, getAwards } = setup();
    await breakGear({ type: 'rod' });
    await breakGear({ type: 'reel' });
    expect(getAwards()).toEqual(['id_reckless']);
  });
});

describe('GameEntity.executeCatchFishTx, what a catch changes', () => {
  it('spends the bait, wears the tackle and starts the statistics', async () => {
    const { catchFish, findGear, db, profile } = setup();
    await catchFish({ rodDamage: 1, reelDamage: 50 });

    expect(db.consumableItem[0].quantity).toBe(1);
    expect(findGear('rod')).toMatchObject({ condition: 49, isBroken: false });
    expect(findGear('reel')).toMatchObject({ condition: 0, isBroken: true });
    expect(profile).toMatchObject({
      equippedRodUid: 'rod',
      equippedReelUid: null,
      xp: 10,
      level: 1,
    });
    expect(db.lakeStatistic).toEqual([
      {
        profileId: 'profile',
        lakeId: 'pond',
        totalCaught: 1,
        totalWeight: 3,
        records: { carp: 3 },
        minWeights: { carp: 3 },
        speciesCounts: { carp: 1 },
        speciesWeights: { carp: 3 },
      },
    ]);
  });

  it('adds to the statistics of the lake', async () => {
    const { catchFish, db } = setup({
      stats: [
        {
          id: 'stat',
          profileId: 'profile',
          lakeId: 'pond',
          updatedAt: 0,
          totalCaught: 2,
          totalWeight: 9,
          records: { carp: 5, bream: 1 },
          minWeights: { carp: 4, bream: 1 },
          speciesCounts: { carp: 2 },
          speciesWeights: { carp: 9 },
        },
      ],
    });
    await catchFish();
    expect(db.lakeStatistic).toHaveLength(1);
    expect(db.lakeStatistic[0]).toMatchObject({
      totalCaught: 3,
      totalWeight: 12,
      records: { carp: 5, bream: 1 },
      minWeights: { carp: 3, bream: 1 },
      speciesCounts: { carp: 3 },
      speciesWeights: { carp: 12 },
    });
  });

  it('keeps no statistics of trash', async () => {
    const { catchFish, db } = setup();
    await catchFish({ isTrash: true });
    expect(db.lakeStatistic).toEqual([]);
  });

  it('raises the level as many times as the experience is enough for', async () => {
    const { catchFish, profile } = setup();
    // 100 for the second level and 324 for the third.
    await catchFish({}, 430);
    expect(profile).toMatchObject({ level: 3, xp: 6 });
  });

  it('gives the achievements of a trophy and of weak tackle', async () => {
    const { catchFish, getAwards } = setup();
    await catchFish({ isTrophy: true, tackleStrengthExceeded: true });
    expect(getAwards()).toEqual(['id_sportsman_fisher', 'id_on_the_edge']);
  });
});

describe('QuestEntity.updateQuestProgress', () => {
  const quest = (id: string, conditions: Row[], progress: Row = {}): Row => ({
    id,
    profileId: 'profile',
    isCompleted: false,
    progress,
    quest: { conditions },
  });
  const run = async (
    conditions: Row[],
    body: Partial<VerifiedCatch>,
    progress: Row = {},
  ) => {
    const { catchFish, db } = setup({
      quests: [quest('quest', conditions, progress)],
    });
    await catchFish(body);
    const { progress: result, isCompleted } = db.playerQuest[0];
    return { progress: result, isCompleted };
  };

  const byMethod = { id: 'a', type: 'CATCH_METHOD', value: 'FLOAT', target: 2 };
  const bySpecies = {
    id: 'b',
    type: 'CATCH_SPECIES',
    value: 'carp',
    target: 1,
  };
  const byLake = {
    id: 'c',
    type: 'CATCH_SPECIES_ON_LAKE',
    value: 'carp',
    lakeId: 'pond',
    target: 1,
  };
  const byTrash = { id: 'd', type: 'CATCH_TRASH', value: '', target: 1 };

  it('counts the way, the fish and the lake', async () => {
    expect(await run([byMethod, bySpecies, byLake, byTrash], {})).toEqual({
      progress: { a: 1, b: 1, c: 1 },
      isCompleted: false,
    });
  });

  it('counts a fish of another lake only as a fish', async () => {
    const result = await run([bySpecies, byLake], { lakeId: 'sea' });
    expect(result.progress).toEqual({ b: 1 });
  });

  it('counts trash as trash only', async () => {
    const result = await run([byMethod, byTrash], {
      speciesId: 'old_boot',
      isTrash: true,
    });
    expect(result.progress).toEqual({ d: 1 });
  });

  it('is done when every condition is met, and never goes over', async () => {
    expect(await run([byMethod, bySpecies], {}, { a: 1, b: 1 })).toEqual({
      progress: { a: 2, b: 1 },
      isCompleted: true,
    });
  });
});
