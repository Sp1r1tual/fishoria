import { act } from 'react';
import axios, {
  AxiosError,
  type AxiosAdapter,
  type AxiosRequestConfig,
} from 'axios';
import i18n from 'i18next';
import { describe, expect, it, vi } from 'vitest';

import { FISH_SPECIES, LAKES } from '@/common/configs/game';
import { formatDate } from '@/common/utils/date.util';
import { getFishPrice, getMedal } from '@/common/utils/fish.utils';
import { RepairModal } from '@/components/Gear/RepairModal';
import { LakeSelect } from '@/components/LakeSelect/LakeSelect';
import { CategoryTabs } from '@/components/UI/CategoryTabs/CategoryTabs';
import { SettingToggle } from '@/components/Settings/SettingToggle';
import { QuantityInput } from '@/components/Shop/QuantityInput';
import { ErrorView } from '@/components/UI/ErrorView/ErrorView';
import { TimeManager } from '@/game/managers/TimeManager';
import { useWorld } from '@/hooks/core/useWorld';
import { errorInterceptors } from '@/http/interceptors/error.interceptor';
import { GameService } from '@/services/game.service';
import { store } from '@/store/store';
import { updateSettings } from '@/store/slices/settingsSlice';
import uiReducer, { addToast, navigateTo } from '@/store/slices/uiSlice';

import uk from '../public/locales/uk/translation.json';
import {
  button,
  find,
  must,
  pressKey,
  render,
  renderApp,
  setUpPage,
  typeInto,
} from './helpers';

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

setUpPage();

describe('error messages', () => {
  const toasts = () => store.getState().ui.toasts.map((t) => t.message);

  const failWith = async (
    status: number,
    message: string,
    options?: AxiosRequestConfig,
  ) => {
    const adapter: AxiosAdapter = async (config) => {
      throw new AxiosError('failed', undefined, config, null, {
        status,
        statusText: '',
        data: { message },
        headers: {},
        config,
      });
    };
    const http = axios.create({ adapter });
    errorInterceptors(http);
    await http.get('/x', options).catch(() => {});
  };

  it('does not show the player a text meant for developers', async () => {
    await failWith(400, 'Profile not found in transaction');
    expect(toasts()).toEqual([uk.errors.unknown]);
  });

  it('blames the server for its own failures', async () => {
    await failWith(500, 'errors.unknown');
    expect(toasts()).toEqual([uk.common.serverUnavailable]);
  });

  it('translates a key sent by the server', async () => {
    await failWith(400, 'shop.notEnoughMoney');
    expect(toasts()).toEqual([uk.shop.notEnoughMoney]);
  });

  it('leaves the failure of a form to the form', async () => {
    await failWith(400, 'errors.unknown', { showsOwnErrors: true });
    expect(toasts()).toEqual([]);
  });

  it('says the same thing once', async () => {
    await failWith(500, '');
    await failWith(500, '');
    expect(toasts()).toHaveLength(1);
  });

  it('still counts every purchase', () => {
    const bought = addToast({ type: 'success', message: 'Bought' });
    const again = addToast({ type: 'success', message: 'Bought' });
    const state = uiReducer(uiReducer(undefined, bought), again);
    expect(state.toasts).toHaveLength(2);
  });

  it('offers to load the page again', () => {
    const onRetry = vi.fn();
    render(<ErrorView message={uk.news.loadError} onRetry={onRetry} />);
    act(() => button(uk.common.retry).click());
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('QuantityInput', () => {
  const setup = (value = 5) => {
    const onChange = vi.fn();
    render(
      <QuantityInput
        id="q"
        itemName="Worm"
        value={value}
        onChange={onChange}
      />,
    );
    return { onChange, input: find<HTMLInputElement>('#q') };
  };

  it('takes a typed number', () => {
    const { onChange, input } = setup();
    typeInto(input, '25');
    expect(onChange.mock.calls).toEqual([[25]]);
  });

  it('never buys nothing: an empty field keeps the last number', () => {
    const { onChange, input } = setup();
    typeInto(input, '');
    expect(input.value).toBe('');
    typeInto(input, '0');
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    expect(input.value).toBe('5');
  });

  it('ignores letters and a third digit', () => {
    const { onChange, input } = setup();
    typeInto(input, '1a234');
    expect(onChange).toHaveBeenLastCalledWith(12);
  });

  it.each([
    [1, uk.shop.less],
    [99, uk.shop.more],
  ])('stops at %i', (value, name) => {
    setup(value);
    const disabled = [...document.querySelectorAll('button:disabled')];
    expect(disabled.map((b) => b.getAttribute('aria-label'))).toEqual([name]);
  });
});

describe('SettingToggle', () => {
  it('is switched by its name too', () => {
    const onChange = vi.fn();
    render(
      <SettingToggle id="s" label="Music" isChecked onChange={onChange} />,
    );
    act(() => find('label span').click());
    expect(onChange.mock.calls).toEqual([[false]]);
  });
});

describe('RepairModal', () => {
  const show = (isRepairing: boolean) => {
    const onRepair = vi.fn();
    render(
      <RepairModal
        repairableItems={[
          {
            id: 'rod_starter',
            uid: 'rod1',
            itemType: 'rod',
            icon: '',
            condition: 0,
          } as never,
        ]}
        kitUid="kit1"
        onRepair={onRepair}
        isRepairing={isRepairing}
        onClose={() => {}}
      />,
    );
    act(() => button(uk.gear_items.rod_starter.name).click());
    return onRepair;
  };

  it('repairs what was chosen', () => {
    expect(show(false)).toHaveBeenCalledOnce();
  });

  it('does not spend a second kit while the first is on its way', () => {
    expect(show(true)).not.toHaveBeenCalled();
  });
});

describe('CategoryTabs', () => {
  const tabs = ['a', 'b', 'c'].map((id) => ({ id, label: id }));

  const show = (activeTab: string) => {
    const onChange = vi.fn();
    render(
      <CategoryTabs tabs={tabs} activeTab={activeTab} onChange={onChange}>
        <p>list</p>
        <div data-no-swipe>row</div>
      </CategoryTabs>,
    );
    const swipe = (selector: string, dx: number, dy = 0) => {
      const target = find(selector);
      const send = (type: string, clientX: number, clientY: number) => {
        const touch = { clientX, clientY };
        const event = new Event(type, { bubbles: true });
        Object.assign(event, { touches: [touch], changedTouches: [touch] });
        act(() => {
          target.dispatchEvent(event);
        });
      };
      send('touchstart', 200, 200);
      send('touchend', 200 + dx, 200 + dy);
      return onChange.mock.calls.splice(0).flat();
    };
    return swipe;
  };

  it('are turned by a swipe over the list', () => {
    const swipe = show('b');
    expect(swipe('p', -100)).toEqual(['c']);
    expect(swipe('p', 100)).toEqual(['a']);
    expect(swipe('p', -10)).toEqual([]);
    expect(swipe('p', -100, 100)).toEqual([]);
    expect(swipe('[data-no-swipe]', -100)).toEqual([]);
  });

  it('do not go round, and wait while none is chosen', () => {
    expect(show('a')('p', 100)).toEqual([]);
    expect(show('c')('p', -100)).toEqual([]);
    expect(show('')('p', -100)).toEqual([]);
  });
});

describe('LakeSelect', () => {
  it('does not let the player in too early and says when to come back', () => {
    renderApp(<LakeSelect />, { player: { level: 1 } });

    for (const { id, unlockLevel } of LAKES) {
      const card = must(
        [...document.querySelectorAll<HTMLElement>('[aria-pressed]')].find(
          ({ textContent }) =>
            textContent?.includes(i18n.t(`lakes.${id}.name`)),
        ),
      );
      act(() => card.click());

      const info = must(document.querySelector('article'));
      const action = must([...info.querySelectorAll('button')].at(-1));
      expect(must(info.querySelector('h1')).textContent).toBe(
        i18n.t(`lakes.${id}.name`),
      );
      expect(action.disabled).toBe(unlockLevel > 1);
      expect(action.textContent).toBe(
        unlockLevel > 1
          ? i18n.t('lakeSelect.opensAt', { level: unlockLevel })
          : uk.lakeSelect.go,
      );
    }
  });

  it('is turned over by the arrows, and Escape closes the time first', () => {
    renderApp(<LakeSelect />, { player: { level: 1 } });
    const name = () => find('h1').textContent;
    const first = name();
    pressKey('ArrowRight');
    expect(name()).toBe(i18n.t(`lakes.${LAKES[1].id}.name`));
    pressKey('ArrowLeft');
    expect(name()).toBe(first);
    expect(document.activeElement?.textContent).toBe(uk.lakeSelect.go);

    store.dispatch(navigateTo('lakeSelect'));
    act(() => button(uk.lakeSelect.time).click());
    pressKey('Escape');
    expect(document.querySelector('[role="slider"]')).toBeNull();
    expect(store.getState().ui.screen).toBe('lakeSelect');
    pressKey('Escape');
    expect(store.getState().ui.screen).toBe('mainMenu');
  });

  it('leaves the time alone under a finger while online', () => {
    store.dispatch(updateSettings({ onlineMode: true }));
    renderApp(<LakeSelect />, { player: { level: 1 } });
    act(() => button(uk.lakeSelect.time).click());
    const slider = find('[role="slider"]');
    // A browser captures every touch by itself.
    slider.hasPointerCapture = () => true;
    const setOwnShift = vi.spyOn(TimeManager, 'setOwnShift');
    act(() => {
      for (const type of ['pointerdown', 'pointermove', 'lostpointercapture']) {
        slider.dispatchEvent(
          new PointerEvent(type, { bubbles: true, clientY: 120 }),
        );
      }
    });
    expect(setOwnShift).not.toHaveBeenCalled();
    expect(store.getState().settings.timeShift).toBeNull();
    setOwnShift.mockRestore();
  });

  it('lets only a player without the others wind the time', () => {
    store.dispatch(updateSettings({ onlineMode: true }));
    renderApp(<LakeSelect />, { player: { level: 1 } });
    expect(document.querySelector('[role="slider"]')).toBeNull();
    act(() => button(uk.lakeSelect.time).click());
    const slider = find('[role="slider"]');
    const press = (key: string) => {
      act(() => slider.focus());
      pressKey(key);
      return store.getState().settings.timeShift;
    };

    expect(slider.getAttribute('aria-disabled')).toBe('true');
    expect(press('End')).toBeNull();

    act(() => find('[name="online-mode"]').click());
    expect(store.getState().settings.onlineMode).toBe(false);
    expect(press('End')).toEqual(expect.any(Number));

    act(() => find('[name="online-mode"]').click());
    expect(store.getState().settings.timeShift).toBeNull();
  });

  it('lets only a player without the others choose the weather', () => {
    store.dispatch(updateSettings({ onlineMode: true }));
    renderApp(<LakeSelect />, { player: { level: 1 } });
    act(() => button(uk.lakeSelect.time).click());
    const press = () => {
      const rain = find(`[aria-label="${uk.weather.rain}"]`);
      act(() => rain.click());
      return store.getState().settings.ownWeather;
    };

    expect(press()).toBeNull();
    act(() => find('[name="online-mode"]').click());
    expect(press()).toBe('rain');
    expect(press()).toBeNull();
    expect(press()).toBe('rain');
    act(() => find('[name="online-mode"]').click());
    expect(store.getState().settings.ownWeather).toBeNull();
  });

  it('brings the common time back to one who goes online', () => {
    vi.spyOn(GameService, 'getWorld').mockReturnValue(new Promise(() => {}));
    const World = () => {
      useWorld();
      return null;
    };
    const getTime = () => TimeManager.getTime('game').getTime();
    store.dispatch(updateSettings({ onlineMode: false }));
    renderApp(<World />);
    const usual = getTime();

    // The terminal of a moderator does it so, past the settings.
    act(() => TimeManager.setOwnShift(5 * 60 * 60 * 1000));
    expect(getTime() - usual).toBeGreaterThan(60 * 60 * 1000);
    act(() => void store.dispatch(updateSettings({ onlineMode: true })));
    expect(getTime() - usual).toBeLessThan(60 * 60 * 1000);
  });
});

describe('texts', () => {
  it('writes the date in the language of the interface', async () => {
    const date = new Date(2025, 2, 9, 15, 5);
    expect(formatDate(date)).toContain('бер');
    await i18n.changeLanguage('en');
    expect(formatDate(date)).toBe('Mar 9, 2025');
    expect(formatDate(date, 'time')).toBe('15:05');
  });

  it('gives a medal from a quarter of the biggest weight on', () => {
    const { max } = FISH_SPECIES.perch.weightRange;
    expect(getMedal('perch', max * 0.34)).toBeUndefined();
    expect(getMedal('perch', max * 0.35)).toBe('bronze');
    expect(getMedal('perch', max * 0.5)).toBe('silver');
    expect(getMedal('perch', max * 0.75)).toBe('gold');
    expect(getMedal('unknown_fish', 100)).toBeUndefined();
  });

  it('prices a fish by its weight, an unknown one too', () => {
    const small = getFishPrice({ speciesId: 'perch', weight: 1 });
    const big = getFishPrice({ speciesId: 'perch', weight: 3 });
    expect(big).toBeGreaterThan(small);
    expect(getFishPrice({ speciesId: 'nothing', weight: 1 })).toBeGreaterThan(
      0,
    );
  });
});
