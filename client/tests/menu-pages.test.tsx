import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios, { AxiosError, type AxiosAdapter } from 'axios';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import {
  beforeAll,
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { LAKES } from '@/common/configs/game';
import { formatDate } from '@/common/utils/date.util';
import { getFishPrice } from '@/common/utils/fish.utils';
import { getWeatherLabel } from '@/common/utils/weather.util';
import { RepairModal } from '@/components/Gear/RepairModal';
import { LakeSelect } from '@/components/LakeSelect/LakeSelect';
import { SettingToggle } from '@/components/Settings/SettingToggle';
import { QuantityInput } from '@/components/Shop/QuantityInput';
import { ErrorView } from '@/components/UI/ErrorView/ErrorView';
import { errorInterceptors } from '@/http/interceptors/error.interceptor';
import { PLAYER_KEYS } from '@/queries/player.queries';
import { store } from '@/store/store';
import uiReducer, { addToast, removeToast } from '@/store/slices/uiSlice';

import en from '../public/locales/en/translation.json';
import uk from '../public/locales/uk/translation.json';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

// The real one asks a server for the texts.
vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

let root: Root;

const render = (node: ReactNode) => act(() => root.render(node));

/** Throws when there is nothing: the test must not go on without it. */
const must = <T,>(value: T | null | undefined): T => {
  if (value == null) throw new Error('Not on the page');
  return value;
};

const find = <T extends HTMLElement>(selector: string) =>
  must(document.querySelector<T>(selector));

const button = (text: string) =>
  must(
    [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(text),
    ),
  );

const type = (input: HTMLInputElement, text: string) =>
  act(() => {
    // React listens to the native setter, not to the property.
    const { set } = must(
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'),
    );
    set?.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

beforeAll(async () => {
  await i18n.use(initReactI18next).init({
    lng: 'uk',
    resources: { uk: { translation: uk }, en: { translation: en } },
    interpolation: { escapeValue: false },
  });
});

beforeEach(() => {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  act(() => root.unmount());
  document.body.innerHTML = '';
  for (const { id } of store.getState().ui.toasts) {
    store.dispatch(removeToast(id));
  }
  await i18n.changeLanguage('uk');
});

describe('error messages', () => {
  const toasts = () => store.getState().ui.toasts.map((t) => t.message);

  const failWith = async (status: number, message: string) => {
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
    await http.get('/x').catch(() => {});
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
    type(input, '25');
    expect(onChange.mock.calls).toEqual([[25]]);
  });

  it('never buys nothing: an empty field keeps the last number', () => {
    const { onChange, input } = setup();
    type(input, '');
    expect(input.value).toBe('');
    type(input, '0');
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    expect(input.value).toBe('5');
  });

  it('ignores letters and a third digit', () => {
    const { onChange, input } = setup();
    type(input, '1a234');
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
        styles={{}}
        t={i18n.t}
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

describe('LakeSelect', () => {
  it('does not let the player in too early and says when to come back', () => {
    const client = new QueryClient();
    client.setQueryData(PLAYER_KEYS.profile(), { level: 1 });
    render(
      <Provider store={store}>
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <LakeSelect />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );

    const actions = [...document.querySelectorAll('article')].map((card) =>
      must([...card.querySelectorAll('button')].at(-1)),
    );
    expect(actions).toHaveLength(LAKES.length);

    LAKES.forEach(({ unlockLevel }, i) => {
      expect(actions[i].disabled).toBe(unlockLevel > 1);
      expect(actions[i].textContent).toBe(
        unlockLevel > 1
          ? i18n.t('lakeSelect.opensAt', { level: unlockLevel })
          : uk.lakeSelect.go,
      );
    });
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

  it('shows the moon on a clear night only', () => {
    expect(getWeatherLabel(i18n.t, 'clear', 23)).toContain('🌙');
    expect(getWeatherLabel(i18n.t, 'clear', 12)).toBe(uk.weather.clear);
    expect(getWeatherLabel(i18n.t, 'rain', 23)).toBe(uk.weather.rain);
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
