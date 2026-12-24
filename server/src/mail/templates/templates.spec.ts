import { getActivationTemplate } from './activation.template';
import { getBanTemplate } from './ban.template';
import { getPasswordResetTemplate } from './password-reset.template';
import { getUnbanTemplate } from './unban.template';

const LETTERS: Record<string, (language: string) => string> = {
  activation: (language) => getActivationTemplate('link', 'Fishoria', language),
  'password reset': (language) =>
    getPasswordResetTemplate('link', 'Fishoria', language),
  ban: (language) => getBanTemplate('', 'Fishoria', language),
  unban: (language) => getUnbanTemplate('Fishoria', language),
};

describe.each(Object.entries(LETTERS))('the %s letter', (_name, getLetter) => {
  it('is in Ukrainian for Ukrainian players', () => {
    expect(getLetter('uk')).toContain('Усі права захищено');
    expect(getLetter('uk')).not.toContain('All rights reserved');
  });

  it('is in English for the others', () => {
    expect(getLetter('en')).toContain('All rights reserved');
    expect(getLetter('en')).not.toMatch(/[а-яіїєґ]/i);
  });
});
