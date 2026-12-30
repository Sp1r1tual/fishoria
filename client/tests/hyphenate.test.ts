import { describe, expect, it } from 'vitest';

import { hyphenate } from '@/common/utils/hyphenate.util';

const show = (text: string) => hyphenate(text).replaceAll('\u00ad', '-');

describe('hyphenate', () => {
  it.each([
    ['Задньофрикційна', 'Задньоф-рик-ційна'],
    ['європейський', 'євро-пей-сь-кий'],
    ['Телескопічне вудилище', 'Телес-ко-пічне вудилище'],
  ])('breaks %s', (word, expected) => {
    expect(show(word)).toBe(expected);
  });

  it('leaves the words of a name that fit on a line', () => {
    expect(hyphenate('Майстер поплавка', 13)).toBe('Майстер поплавка');
    expect(hyphenate('Склопластикове вудилище', 13)).toContain('\u00ad');
  });

  it('leaves short and Latin words alone', () => {
    expect(show('Короп і щука, Fluorocarbon')).toBe(
      'Короп і щука, Fluorocarbon',
    );
  });
});
