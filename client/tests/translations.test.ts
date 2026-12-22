import { describe, expect, it } from 'vitest';

import {
  BAITS,
  CATCH_RESULT,
  FISH_SPECIES,
  GROUNDBAITS,
  LAKES,
  SHOP_GADGETS,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '@/common/configs/game';

import en from '../public/locales/en/translation.json';
import uk from '../public/locales/uk/translation.json';

/** Flat `a.b.c` -> text. List items get their index as the key. */
const flatten = (tree: object, prefix = ''): Map<string, string> =>
  new Map(
    Object.entries(tree).flatMap(([key, value]: [string, unknown]) =>
      typeof value === 'object' && value !== null
        ? [...flatten(value, `${prefix}${key}.`)]
        : [[prefix + key, String(value)] as const],
    ),
  );

const placeholders = (text: string) =>
  [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();

/** `items_few` and `items_many` are forms of `items`: they differ by language. */
const withoutPlural = (key: string) =>
  key.replace(/_(zero|one|two|few|many|other)$/, '');

describe('translations', () => {
  const texts = { en: flatten(en), uk: flatten(uk) };

  it('has the same keys in both languages', () => {
    const keys = (map: Map<string, string>) =>
      [...new Set([...map.keys()].map(withoutPlural))].sort();
    expect(keys(texts.uk)).toEqual(keys(texts.en));
  });

  it('uses the same placeholders in both languages', () => {
    for (const [key, text] of texts.en) {
      const ukText = texts.uk.get(key);
      if (ukText === undefined) continue;
      expect(placeholders(ukText), key).toEqual(placeholders(text));
    }
  });

  it.each(['en', 'uk'] as const)('names all game content (%s)', (lang) => {
    const gear = [
      ...SHOP_RODS,
      ...SHOP_REELS,
      ...SHOP_LINES,
      ...SHOP_HOOKS,
      ...SHOP_GADGETS,
    ];
    const required = [
      ...Object.keys(FISH_SPECIES).map((id) => `fish.${id}.name`),
      ...LAKES.map((lake) => `lakes.${lake.id}.name`),
      ...Object.keys(BAITS).map((id) => `baits.${id}.name`),
      ...Object.keys(GROUNDBAITS).map((id) => `groundbaits.${id}.name`),
      ...gear.map((item) => `gear_items.${item.id}.name`),
      ...CATCH_RESULT.trashItems.map((id) => `trash.${id}.name`),
    ];
    expect(required.filter((key) => !texts[lang].get(key))).toEqual([]);
  });
});
