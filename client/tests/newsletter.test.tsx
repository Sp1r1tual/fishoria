import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NewsletterSection } from '@/components/Settings/NewsletterSection';
import { NewsletterService } from '@/services/newsletter.service';

import { find, renderApp, setUpPage } from './helpers';

vi.mock('@/services/newsletter.service', () => ({
  NewsletterService: { getSubscription: vi.fn(), updateSubscription: vi.fn() },
}));
vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

setUpPage();

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
const toggle = () => find('#newsletter') as HTMLInputElement;

const open = async () => {
  renderApp(<NewsletterSection />);
  await settle();
};
const click = async () => {
  act(() => toggle().click());
  await settle();
};

describe('news by email', () => {
  beforeEach(() => {
    vi.mocked(NewsletterService.getSubscription).mockResolvedValue({
      isSubscribed: false,
    });
  });

  it('is off until the player agrees', async () => {
    vi.mocked(NewsletterService.updateSubscription).mockImplementation(
      async (isSubscribed) => ({ isSubscribed }),
    );
    await open();
    expect(toggle().checked).toBe(false);

    await click();
    expect(NewsletterService.updateSubscription).toHaveBeenCalledWith(
      true,
      expect.anything(),
    );
    expect(toggle().checked).toBe(true);
  });

  it('goes back when the choice was not saved', async () => {
    vi.mocked(NewsletterService.updateSubscription).mockRejectedValue(
      new Error('down'),
    );
    await open();
    await click();
    expect(toggle().checked).toBe(false);
  });

  it('is not shown when the choice is unknown', async () => {
    vi.mocked(NewsletterService.getSubscription).mockRejectedValue(
      new Error('down'),
    );
    await open();
    expect(document.querySelector('#newsletter')).toBeNull();
  });
});
