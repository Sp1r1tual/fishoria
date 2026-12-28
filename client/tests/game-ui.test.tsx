import { act, createRef } from 'react';
import i18n from 'i18next';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BAIT_IDS,
  getLakeById,
  LAKES,
  SHOP_HOOKS,
  SHOP_RODS,
} from '@/common/configs/game';
import { DAILY_REWARDS } from '@/common/configs/game/daily-rewards.config';
import type { IPlayerProfile, IUser, UserRole } from '@/common/types';
import { getBaitName, isLure } from '@/common/utils/bait.util';
import { NotFound } from '@/components/errors/NotFound';
import { LossSync } from '@/components/GameCanvas/LossSync';
import { PortraitOverlay } from '@/components/GameCanvas/PortraitOverlay';
import { Gear } from '@/components/Gear/Gear';
import { ActionControl } from '@/components/HUD/ActionControl/ActionControl';
import { DebugTerminal } from '@/components/HUD/DebugTerminal/DebugTerminal';
import { HUD } from '@/components/HUD/HUD';
import overload from '@/components/HUD/OverloadOverlay/OverloadOverlay.module.css';
import { Picker } from '@/components/HUD/Picker/Picker';
import { Shop } from '@/components/Shop/Shop';
import { DebugLegend } from '@/components/UI/DebugLegend/DebugLegend';
import legend from '@/components/UI/DebugLegend/DebugLegend.module.css';
import { FullscreenTip } from '@/components/UI/FullscreenTip/FullscreenTip';
import { ConfirmChoiceModal } from '@/components/UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { DailyRewardModal } from '@/components/UI/modals/DailyRewardModal/DailyRewardModal';
import { WoodySelect } from '@/components/UI/WoodySelect/WoodySelect';
import type { LakeScene } from '@/game/engine/scenes/LakeScene';
import { GameEvents } from '@/game/engine/GameEvents';
import { TimeManager } from '@/game/managers/TimeManager';
import { store } from '@/store/store';
import {
  resetGame,
  setCurrentLake,
  setLossEvent,
  setPhase,
} from '@/store/slices/gameSlice';
import { clearAuth, setUser } from '@/store/slices/authSlice';
import { updateSettings } from '@/store/slices/settingsSlice';
import { navigateTo } from '@/store/slices/uiSlice';

import uk from '../public/locales/uk/translation.json';
import {
  button,
  find,
  must,
  pressKey,
  render,
  renderApp,
  setUpPage,
} from './helpers';

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

setUpPage();

const click = (element: HTMLElement) => act(() => element.click());

const pressOutside = () =>
  act(() => {
    document.body.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true }),
    );
  });

const watchGameKeys = () => {
  const onKey = vi.fn();
  window.addEventListener('keydown', onKey);
  return {
    onKey,
    stop: () => window.removeEventListener('keydown', onKey),
  };
};

const player: Partial<IPlayerProfile> = {
  level: 3,
  xp: 0,
  money: 20000,
  consumables: [],
  gearItems: [
    {
      uid: 'kit1',
      id: 'repair_kit',
      itemId: 'repair_kit',
      itemType: 'gadget',
      condition: 100,
    },
  ],
};

describe('list above a button of the bottom bar', () => {
  const show = (disabled = false) => {
    const onPick = vi.fn();
    render(
      <Picker
        label="Bait"
        size="items"
        options={[
          { id: 'worm', label: 'Worm' },
          { id: 'corn', label: 'Corn' },
        ]}
        activeId="worm"
        onPick={onPick}
        disabled={disabled}
      />,
    );
    return onPick;
  };
  const isOpen = () => document.body.textContent?.includes('Corn') ?? false;

  it('closes after a choice', () => {
    const onPick = show();
    click(button('Bait'));
    expect(document.activeElement?.textContent).toBe('Worm');
    click(button('Corn'));
    expect(onPick.mock.calls).toEqual([['corn']]);
    expect(isOpen()).toBe(false);
  });

  it('is led by the arrows, which the lake does not get', () => {
    show();
    click(button('Bait'));
    const { onKey, stop } = watchGameKeys();
    const at = () => document.activeElement?.textContent;
    pressKey('ArrowDown');
    expect(at()).toBe('Corn');
    pressKey('ArrowDown');
    expect(at()).toBe('Corn');
    pressKey('Home');
    expect(at()).toBe('Worm');
    expect(pressKey(' ').defaultPrevented).toBe(false);
    stop();
    expect(onKey).not.toHaveBeenCalled();

    click(button('Corn'));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Bait');
  });

  it('closes when the player presses the water', () => {
    show();
    click(button('Bait'));
    pressOutside();
    expect(isOpen()).toBe(false);
  });

  it('closes on Escape and does not send the player home', () => {
    const game = watchGameKeys();
    show();
    click(button('Bait'));
    pressKey('Escape');
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(button('Bait'));
    expect(game.onKey).not.toHaveBeenCalled();

    pressKey('Escape');
    expect(game.onKey).toHaveBeenCalledOnce();
    game.stop();
  });

  it('does not come back by itself after a cast', () => {
    show();
    click(button('Bait'));
    show(true);
    expect(isOpen()).toBe(false);
    show(false);
    expect(isOpen()).toBe(false);
  });
});

describe('WoodySelect', () => {
  it('is used with the keyboard alone', () => {
    const onChange = vi.fn();
    render(
      <WoodySelect
        value="a"
        options={['a', 'b', 'c'].map((value) => ({ value, label: value }))}
        onChange={onChange}
      />,
    );
    const isOpen = () => find('button').getAttribute('aria-expanded');
    find('button').focus();

    pressKey('ArrowDown');
    expect(isOpen()).toBe('true');
    pressKey('Escape');
    expect(isOpen()).toBe('false');
    expect(onChange).not.toHaveBeenCalled();

    pressKey('Enter');
    pressKey('End');
    pressKey('Enter');
    expect(isOpen()).toBe('false');
    expect(onChange.mock.calls).toEqual([['c']]);
  });
});

describe('the lake', () => {
  const sceneRef = createRef<LakeScene>();
  const lake = LAKES[0];

  afterEach(() => {
    act(() => {
      store.dispatch(resetGame());
      store.dispatch(updateSettings({ onlineMode: true }));
    });
  });

  it('draws the scale of depths and the red edges once', () => {
    store.dispatch(updateSettings({ onlineMode: false }));
    store.dispatch(setCurrentLake(lake.id));
    renderApp(
      <>
        <HUD sceneRef={sceneRef} topOnly debugActive />
        <HUD sceneRef={sceneRef} bottomOnly debugActive />
      </>,
      { player },
    );
    act(() => {
      GameEvents.emit('phase', 'reeling');
      GameEvents.emit('tension', { value: 1, isOverloaded: true });
    });

    const count = (name: string) =>
      document.getElementsByClassName(name).length;
    expect(count(legend.legend)).toBe(1);
    expect(count(overload.overlay)).toBe(1);
  });

  it('asks before Escape takes the player home', () => {
    store.dispatch(updateSettings({ onlineMode: false }));
    store.dispatch(setCurrentLake(lake.id));
    renderApp(
      <>
        <HUD sceneRef={sceneRef} topOnly />
        <HUD sceneRef={sceneRef} bottomOnly />
      </>,
      { player },
    );
    const question = () => document.querySelectorAll('[role="dialog"]').length;
    const lakeId = () => store.getState().game.currentLakeId;

    pressKey('Escape');
    expect(question()).toBe(1);
    pressKey('Escape');
    expect(question()).toBe(0);
    expect(lakeId()).toBe(lake.id);

    pressKey('Escape');
    click(button(uk.hud.exit.confirm));
    expect(lakeId()).toBeNull();
  });

  it.each<[UserRole, boolean]>([
    ['PLAYER', false],
    ['MODERATOR', true],
  ])('%s: the debug button is there: %s', (role, isThere) => {
    store.dispatch(setUser({ id: 'u1', role } as IUser));
    renderApp(<HUD sceneRef={sceneRef} bottomOnly />, { player });
    const debugButton = document.querySelector(
      `[aria-label="${uk.debug.title}"]`,
    );
    act(() => {
      store.dispatch(clearAuth());
    });
    expect(!!debugButton).toBe(isThere);
  });

  it.each([
    [10000, false],
    [100, true],
  ])('offers the echo sounder at the lake: %s coins', (money, isRefused) => {
    renderApp(<HUD sceneRef={sceneRef} bottomOnly />, {
      player: { ...player, money, hasEchoSounder: false },
    });
    click(button(`${uk.gear_items.echo_sounder.name}: ${uk.shop.buy}`));

    const dialog = find('[role="dialog"]');
    expect(dialog.textContent).toContain(uk.gear_items.echo_sounder.name);
    expect(dialog.textContent.includes(uk.shop.notEnoughMoney)).toBe(isRefused);
    const buy = [...dialog.querySelectorAll('button')].at(-1);
    expect(buy?.disabled).toBe(isRefused);
  });

  it('runs the commands of the terminal', () => {
    store.dispatch(updateSettings({ onlineMode: false }));
    renderApp(<DebugTerminal onClose={() => {}} />, { player });
    click(button(uk.debug.terminal));
    const log = () => find('[role="log"]').textContent;

    click(button(uk.weather.rain));
    expect(TimeManager.getForecast()[0]).toBe('rain');
    expect(log()).toContain('weather rain');

    click(button('12:00'));
    expect(TimeManager.getTime('game').getUTCHours()).toBe(12);
    act(() => TimeManager.setGameTime(null));
  });

  it('holds the reel until the button is released', () => {
    const setPlayerReeling = vi.fn();
    const scene = {
      setPlayerReeling,
      getPhase: () => 'reeling',
    } as unknown as LakeScene;
    act(() => {
      store.dispatch(setPhase('reeling'));
    });
    renderApp(
      <ActionControl sceneRef={{ current: scene }} isSpinningRod={false} />,
    );
    const reel = find(`[aria-label="${uk.hud.reel}"]`);
    const capture = vi.fn();
    reel.setPointerCapture = capture;
    const send = (type: string) =>
      act(() => {
        reel.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerId: 7 }),
        );
      });

    send('pointerdown');
    expect(capture).toHaveBeenCalledExactlyOnceWith(7);
    send('pointerout');
    expect(setPlayerReeling.mock.calls).toEqual([[true]]);

    send('pointerup');
    expect(setPlayerReeling).toHaveBeenLastCalledWith(false);
  });

  it('strikes at once, even before the picture knows of the bite', () => {
    const setPlayerReeling = vi.fn();
    const hookFishExternal = vi.fn();
    const scene = {
      setPlayerReeling,
      hookFishExternal,
      getPhase: () => 'bite',
    } as unknown as LakeScene;
    act(() => {
      store.dispatch(setPhase('waiting'));
    });
    renderApp(<ActionControl sceneRef={{ current: scene }} isSpinningRod />);
    const reel = find(`[aria-label="${uk.hud.reel}"]`);
    reel.setPointerCapture = vi.fn();
    act(() => {
      reel.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    });
    expect(hookFishExternal).toHaveBeenCalledTimes(1);
    expect(setPlayerReeling).toHaveBeenCalledWith(true);
  });

  it.each(LAKES)('$id: the scale goes down to the bottom', ({ id }) => {
    const { minDepth, maxDepth } = must(getLakeById(id)).depthMap;
    render(<DebugLegend minDepth={minDepth} maxDepth={maxDepth} />);
    const labels = [...document.getElementsByClassName(legend.label)];
    const depths = labels.map(({ textContent }) => {
      expect(textContent).toMatch(/^\d+\.\d м$/);
      return parseFloat(textContent);
    });

    expect(depths[0]).toBe(minDepth);
    expect(depths.at(-1)).toBe(maxDepth);
    expect(depths).toEqual([...new Set(depths)].sort((a, b) => a - b));
    expect(depths.length).toBeGreaterThan(3);
    expect(depths.length).toBeLessThan(13);
  });

  it('says in one sentence what is lost', () => {
    act(() => {
      store.dispatch(
        setLossEvent({
          reason: 'tension',
          itemNames: ['Гачок', 'Черв’як'],
          lostMeters: 12.4,
          overload: { weight: '5.20', limit: 3, item: 'Нитка' },
        }),
      );
    });
    renderApp(<LossSync />);
    expect(document.body.textContent).toContain(
      'Втрачено: «Гачок», «Черв’як» і 12 м ліски',
    );
    expect(document.body.textContent).toContain(
      'важила 5.20 кг, а снасть тримає до 3 кг. Найслабше в ній: «Нитка»',
    );
    click(button(uk.nav.ok));
    expect(store.getState().game.lossEvent).toBeNull();
  });

  it.each(['uk', 'en'])('names every bait and lure (%s)', async (language) => {
    await i18n.changeLanguage(language);
    const lures = SHOP_HOOKS.map(({ id }) => id).filter(isLure);
    expect(lures).not.toEqual([]);

    for (const id of [...BAIT_IDS, ...lures]) {
      expect(getBaitName(i18n.t, id)).not.toContain(id);
    }
  });
});

describe('big numbers', () => {
  it.each([
    ['uk', '20\u00a0000'],
    ['en', '20,000'],
  ])('are easy to read (%s)', async (language, expected) => {
    await i18n.changeLanguage(language);
    renderApp(<Shop />, { player });
    expect(document.body.textContent).toContain(expected);
  });
});

describe('confirmation', () => {
  const show = (isLoading: boolean) => {
    const onCancel = vi.fn();
    render(
      <ConfirmChoiceModal
        isOpen
        title="Buy?"
        message="Rod"
        onConfirm={() => {}}
        onCancel={onCancel}
        isLoading={isLoading}
      />,
    );
    pressKey('Escape');
    click(must(find('[role=dialog]').parentElement));
    return onCancel;
  };

  it('is cancelled with Escape or beside the window', () => {
    expect(show(false)).toHaveBeenCalledTimes(2);
  });

  it('stays while the answer is on its way', () => {
    expect(show(true)).not.toHaveBeenCalled();
  });

  const pictureIn = (dialog: HTMLElement) =>
    dialog.querySelector('img')?.getAttribute('src');

  it('shows what is bought', () => {
    const rod = must(SHOP_RODS.find(({ price }) => price > 0));
    renderApp(<Shop />, { player });
    click(button(uk.shop.tabs.rods));
    click(button(uk.shop.buyItem));

    const dialog = find('[role=dialog]');
    expect(dialog.textContent).toContain(i18n.t(`gear_items.${rod.id}.name`));
    expect(pictureIn(dialog)).toBe(rod.icon);
  });

  it('shows what is thrown away, and only asks', () => {
    const [rod] = SHOP_RODS;
    const owned = { uid: 'rod1', id: rod.id, itemId: rod.id };
    renderApp(<Gear />, {
      player: {
        ...player,
        gearItems: [{ ...owned, itemType: 'rod', condition: 50 }],
      },
    });
    click(find(`[title="${uk.common.remove}"]`));

    const dialog = find('[role=dialog]');
    expect(dialog.textContent).toContain(
      `«${i18n.t(`gear_items.${rod.id}.name`)}»`,
    );
    expect(pictureIn(dialog)).toBe(rod.icon);
    pressKey('Escape');
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(find(`[title="${uk.common.remove}"]`)).toBeTruthy();
  });
});

describe('windows of the menu', () => {
  it('shows the whole week of the daily bonus', () => {
    renderApp(<DailyRewardModal />, {
      player: { ...player, dailyReward: DAILY_REWARDS[2] },
    });
    const days = [...document.querySelectorAll('li')];
    expect(days).toHaveLength(DAILY_REWARDS.length);
    expect(days.map((day) => day.textContent?.includes('✓'))).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(find('[aria-current=date]')).toBe(days[2]);
    expect(days.every((day) => day.querySelector('img'))).toBe(true);
  });

  it('opens the full screen itself where the browser can', () => {
    const requestFullscreen = vi.fn(() => Promise.resolve());
    document.documentElement.requestFullscreen = requestFullscreen;
    const onClose = vi.fn();
    const show = (fullscreenEnabled: boolean) => {
      Object.defineProperty(document, 'fullscreenEnabled', {
        value: fullscreenEnabled,
        configurable: true,
      });
      render(null);
      render(<FullscreenTip onClose={onClose} />);
    };

    show(false);
    expect(() => button(uk.fullscreen.enter)).toThrow();
    show(true);
    click(button(uk.fullscreen.enter));
    expect(requestFullscreen).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('turns the screen of a phone, or says how to and lets go back', async () => {
    const lock = vi.fn(() => Promise.reject(new Error('not supported')));
    const requestFullscreen = vi.fn(() => Promise.resolve());
    document.documentElement.requestFullscreen = requestFullscreen;
    const setBrowser = (canTurn: boolean) => {
      Object.defineProperty(document, 'fullscreenEnabled', {
        value: canTurn,
        configurable: true,
      });
      Object.defineProperty(window.screen, 'orientation', {
        value: canTurn ? { lock } : {},
        configurable: true,
      });
    };

    setBrowser(true);
    renderApp(<PortraitOverlay t={i18n.t} />, { player });
    expect(document.body.textContent).not.toContain(uk.portrait.locked);
    await act(async () => button(uk.portrait.turn).click());
    expect(requestFullscreen).toHaveBeenCalledOnce();
    expect(lock).toHaveBeenCalledWith('landscape');
    expect(document.body.textContent).toContain(uk.portrait.locked);

    act(() => {
      store.dispatch(setCurrentLake('forest_lake'));
      store.dispatch(navigateTo('game'));
    });
    click(button(uk.nav.back));
    expect(store.getState().ui.screen).toBe('mainMenu');
    expect(store.getState().game.currentLakeId).toBeNull();
  });

  it('says on the repair kit what it does', () => {
    renderApp(<Gear />, { player });
    expect(document.body.textContent).toContain(uk.gear.repair);
  });

  it('leads home from an address that is not there', () => {
    renderApp(
      <Routes>
        <Route path="/" element="Home" />
        <Route path="*" element={<NotFound />} />
      </Routes>,
      { url: '/nowhere' },
    );
    expect(find('h1').textContent).toBe(uk.notFound.title);
    click(button(uk.errorPage.goHome));
    expect(document.body.textContent).toBe('Home');
  });
});
