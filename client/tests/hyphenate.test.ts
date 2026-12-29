import { describe, expect, it } from 'vitest';

import { hyphenate } from '@/common/utils/hyphenate.util';

const show = (text: string) => hyphenate(text).replaceAll('\u00ad', '-');

describe('hyphenate', () => {
  it.each([
    ['Задньофрикційна', 'Задньоф-рик-ційна'],
    ['європейський', 'євро-пей-сь-кий'],
    ['Телескопічне вудилище', 'Телес-ко-пічне вуди-лище'],
  ])('breaks %s', (word, expected) => {
    expect(show(word)).toBe(expected);
  });

  it('leaves short and Latin words alone', () => {
    expect(show('Короп і щука, Fluorocarbon')).toBe(
      'Короп і щука, Fluorocarbon',
    );
  });
});
