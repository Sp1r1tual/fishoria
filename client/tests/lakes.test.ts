import { describe, expect, it } from 'vitest';

import { FISH_SPECIES, LAKES } from '@/common/configs/game';
import type { VapourType } from '@/common/types';
import { HELP_TOPICS } from '@/components/Help/Help.config';
import { getVapourShare } from '@/game/engine/effects/VapourEffect';
import { createWaterTopReader } from '@/game/engine/rendering/lake-geometry';

import en from '../public/locales/en/translation.json';
import uk from '../public/locales/uk/translation.json';

/** What is easy to forget with a new lake. See docs/NEW_LAKE.md. */
describe.each(LAKES)('the lake $id', (lake) => {
  const { environment } = lake;
  const { sky, shore = {} } = environment;
  const { lights = [], windows = [], vapours = [] } = shore;
  const getWaterTop = createWaterTopReader(lake);
  const getSkyline = (x: number) => {
    const place = x * (sky.skyline.length - 1);
    const left = Math.min(sky.skyline.length - 2, Math.floor(place));
    const [from, to] = sky.skyline.slice(left, left + 2);
    return from + (to - from) * (place - left);
  };
  /** The skyline goes in steps: a roof may stand a little over it. */
  const expectOnShore = (x: number, y: number, name: string) => {
    expect(x, name).toBeGreaterThanOrEqual(0);
    expect(x, name).toBeLessThanOrEqual(1);
    expect(y, `${name}: in the sky`).toBeGreaterThan(getSkyline(x) - 0.012);
    expect(y, `${name}: in the water`).toBeLessThan(getWaterTop(x));
  };

  it('is the only one with its id', () => {
    expect(LAKES.filter(({ id }) => id === lake.id)).toHaveLength(1);
  });

  it.each([
    ['en', en],
    ['uk', uk],
  ])('has its name and its story in %s', (_, { lakes }) => {
    const texts = (
      lakes as Record<string, { name: string; description: string }>
    )[lake.id];
    expect(texts?.name).toBeTruthy();
    expect(texts?.description).toBeTruthy();
  });

  it('has its picture and its answer in the help', () => {
    const topic = HELP_TOPICS.findIndex(({ pictures }) =>
      pictures?.includes(lake.timeOfDayConfig.day.thumbnailUrl),
    );
    expect(topic).toBeGreaterThanOrEqual(0);
    expect(
      HELP_TOPICS[topic].pictures?.indexOf(
        lake.timeOfDayConfig.day.thumbnailUrl,
      ),
    ).toBe(LAKES.indexOf(lake));
    for (const { help } of [en, uk]) {
      expect(help.sections[topic].items).toHaveLength(LAKES.length);
    }
  });

  it('has known fish only', () => {
    const species = lake.fishSpawns.species ?? [];
    expect(species.length).toBeGreaterThan(0);
    for (const { speciesId } of species) {
      expect(FISH_SPECIES[speciesId], speciesId).toBeDefined();
    }
  });

  it('has its lights and smoke on the shore', () => {
    expect(windows.length % 3).toBe(0);
    for (let i = 0; i < windows.length; i += 3) {
      expectOnShore(windows[i], windows[i + 1], `window ${i / 3}`);
      expect(windows[i + 2]).toBeGreaterThan(0);
      expect(windows[i + 2]).toBeLessThanOrEqual(1);
    }
    for (const { kind, x, y, to } of lights) {
      expectOnShore(x, y, kind);
      if (to !== undefined) expectOnShore(to, y, kind);
    }
    for (const { kind, x, y } of vapours) expectOnShore(x, y, kind);
  });
});

it('smoke and mist come at their hours', () => {
  const share = (kind: VapourType, hour: number) =>
    getVapourShare(kind, hour, 'clear');
  expect(share('campfire', 13)).toBe(0);
  expect(share('campfire', 23)).toBe(1);
  expect(share('chimney', 6)).toBeGreaterThan(share('chimney', 13));
  expect(getVapourShare('slope', 13, 'rain')).toBeGreaterThan(
    share('slope', 13),
  );
});
