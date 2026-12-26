import { useId } from 'react';

import type { WeatherType } from '@/common/types';

interface IWeatherIconProps {
  weather: WeatherType;
  isNight?: boolean;
  className?: string;
}

const CLOUD =
  'M17 47a10 10 0 0 1-1.4-19.9A15 15 0 0 1 44.6 23 11.6 11.6 0 0 1 48 47z';

/** Top and bottom of the cloud. At night it is darker than the moon behind it. */
const CLOUD_COLORS = {
  day: { cloudy: ['#ffffff', '#b4c3d6'], rain: ['#c3d0e0', '#71839b'] },
  night: { cloudy: ['#8fa2bf', '#4d607f'], rain: ['#74869f', '#3d4d68'] },
};

/** The sun, the moon, a cloud, the rain. At night the moon is behind them. */
export function WeatherIcon({
  weather,
  isNight = false,
  className,
}: IWeatherIconProps) {
  const id = useId();
  const isClear = weather === 'clear';
  const [cloudTop, cloudBottom] =
    CLOUD_COLORS[isNight ? 'night' : 'day'][
      weather === 'rain' ? 'rain' : 'cloudy'
    ];

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-sun`} cx="40%" cy="36%">
          <stop offset="0" stopColor="#fff3b8" />
          <stop offset="0.6" stopColor="#ffd046" />
          <stop offset="1" stopColor="#f79a1c" />
        </radialGradient>
        <linearGradient id={`${id}-moon`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffdf0" />
          <stop offset="1" stopColor="#c9d6ee" />
        </linearGradient>
        <linearGradient id={`${id}-cloud`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={cloudTop} />
          <stop offset="1" stopColor={cloudBottom} />
        </linearGradient>
      </defs>

      <g transform={isClear ? undefined : 'translate(23 -3) scale(0.6)'}>
        {isNight ? (
          <path
            d="M41 8a25 25 0 1 0 15 36A21 21 0 0 1 41 8z"
            fill={`url(#${id}-moon)`}
          />
        ) : (
          <>
            <g stroke="#ffc53d" strokeWidth="4.4" strokeLinecap="round">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
                <path
                  key={angle}
                  d="M32 4v7"
                  transform={`rotate(${angle} 32 32)`}
                />
              ))}
            </g>
            <circle cx="32" cy="32" r="15" fill={`url(#${id}-sun)`} />
          </>
        )}
      </g>

      {!isClear && (
        <path
          d={CLOUD}
          fill={`url(#${id}-cloud)`}
          transform={weather === 'rain' ? 'translate(0 -5)' : 'translate(0 5)'}
        />
      )}
      {weather === 'rain' && (
        <g stroke="#5cb8ff" strokeWidth="3.6" strokeLinecap="round">
          <path d="M20 48l-3 8M32 48l-3 10M44 48l-3 8" />
        </g>
      )}
    </svg>
  );
}
