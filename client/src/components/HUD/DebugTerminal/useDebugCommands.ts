import axios from 'axios';
import { useTranslation } from 'react-i18next';

import type { WeatherType } from '@/common/types';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { useAddMoneyMutation } from '@/queries/player.queries';
import { getGameSocket } from '@/services/socket.service';
import { setWeather } from '@/store/slices/gameSlice';
import { store } from '@/store/store';

import { TimeManager } from '@/game/managers/TimeManager';

export const WEATHERS: WeatherType[] = ['clear', 'cloudy', 'rain'];

export type LogType = 'cmd' | 'info' | 'error' | 'success';

interface IDebugCommandsOptions {
  log: (text: string, type: LogType) => void;
  onClear: () => void;
  onClose: () => void;
}

const formatHour = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

const getServerMessage = (error: unknown): string | undefined => {
  if (!axios.isAxiosError(error)) return undefined;
  const message = error.response?.data?.message;
  return Array.isArray(message) ? message[0] : message;
};

/**
 * Runs a line of the terminal. On the common lake the weather and the time are
 * changed by the server, which checks the role itself.
 */
export function useDebugCommands({
  log,
  onClear,
  onClose,
}: IDebugCommandsOptions) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const onlineMode = useAppSelector((state) => state.settings.onlineMode);
  const { mutateAsync: addMoney } = useAddMoneyMutation();

  const logUsage = (usage: string) =>
    log(t('debug.log.usage', { usage }), 'error');

  const commands: Record<string, (args: string[]) => void | Promise<void>> = {
    help: () =>
      ['weather', 'time', 'addMoney', 'clear', 'exit'].forEach((name) =>
        log(t(`debug.help.${name}`), 'info'),
      ),

    weather: ([name = '']) => {
      const weather = WEATHERS.find((type) => type === name.toLowerCase());
      if (!weather) return logUsage(`weather ${WEATHERS.join(' | ')}`);

      if (onlineMode) {
        getGameSocket().emit('game:admin:set_weather', { weather });
      } else {
        dispatch(setWeather(weather));
      }
      log(
        t(onlineMode ? 'debug.log.weatherForAll' : 'debug.log.weather', {
          weather: t(`weather.${weather}`),
        }),
        'success',
      );
    },

    time: ([value]) => {
      if (value === undefined) {
        const now = TimeManager.getTime('game').toISOString().slice(11, 16);
        return log(t('debug.log.timeNow', { time: now }), 'info');
      }
      const hour = Number(value);
      if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
        return logUsage('time 0–23');
      }

      if (onlineMode) {
        getGameSocket().emit('game:admin:set_time', { hour });
      } else {
        TimeManager.setGameTime(hour);
        const { weather, weatherForecast, lastWeatherUpdateHour } =
          store.getState().game;
        TimeManager.saveSessionData(
          weather,
          weatherForecast,
          lastWeatherUpdateHour,
        );
      }
      log(
        t(onlineMode ? 'debug.log.timeForAll' : 'debug.log.time', {
          time: formatHour(hour),
        }),
        'success',
      );
    },

    'add-money': async (args) => {
      const amount = Number(args.at(-1));
      const targetUserId = args.length > 1 ? args[0] : undefined;
      if (!Number.isInteger(amount) || amount <= 0) {
        return logUsage('add-money [user id] 100');
      }
      try {
        await addMoney({ amount, targetUserId });
        log(t('debug.log.money', { amount }), 'success');
      } catch (error) {
        log(getServerMessage(error) ?? t('debug.log.moneyFailed'), 'error');
      }
    },

    clear: onClear,
    exit: onClose,
  };

  return (line: string) => {
    const [name, ...args] = line.trim().split(/\s+/);
    if (!name) return;

    log(line.trim(), 'cmd');
    const key = name.toLowerCase();
    if (Object.hasOwn(commands, key)) void commands[key](args);
    else log(t('debug.log.unknown', { name }), 'error');
  };
}
