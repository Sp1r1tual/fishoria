import { useId } from 'react';

import type { WeatherType } from '@/common/types';

interface IWeatherIconProps {
  weather: WeatherType;
  isNight?: boolean;
  className?: string;
}

const CLOUD =
  'M17 47a10 10 0 0 1-1.4-19.9A15 15 0 0 1 44.6 23 11.6 11.6 0 0 1 48 47z';

const DROPS = 'M20 48l-3 8M32 48l-3 10M44 48l-3 8';

const CLOUD_COLORS = {
  day: { cloudy: ['#ffffff', '#b4c3d6'], rain: ['#c3d0e0', '#71839b'] },
  night: { cloudy: ['#d3def0', '#8398ba'], rain: ['#b3c2da', '#677c9f'] },
};

const BACKING = 'var(--weather-backing, #0a1530)';
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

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
    <svg
      viewBox="0 0 64 64"
      overflow="visible"
      className={className}
      aria-hidden="true"
    >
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
            stroke={BACKING}
            strokeWidth={isClear ? 6 : 9}
            strokeLinejoin="round"
            paintOrder="stroke"
          />
        ) : (
          <>
            {[
              { stroke: BACKING, strokeWidth: isClear ? 10 : 13 },
              { stroke: '#ffc53d', strokeWidth: 4.8 },
            ].map((line) => (
              <g key={line.stroke} {...line} strokeLinecap="round">
                {RAYS.map((angle) => (
                  <path
                    key={angle}
                    d="M32 4v7"
                    transform={`rotate(${angle} 32 32)`}
                  />
                ))}
              </g>
            ))}
            <circle
              cx="32"
              cy="32"
              r="15"
              fill={`url(#${id}-sun)`}
              stroke={BACKING}
              strokeWidth={isClear ? 5 : 8}
              paintOrder="stroke"
            />
          </>
        )}
      </g>

      {!isClear && (
        <path
          d={CLOUD}
          fill={`url(#${id}-cloud)`}
          stroke={BACKING}
          strokeWidth="6"
          strokeLinejoin="round"
          paintOrder="stroke"
          transform={weather === 'rain' ? 'translate(0 -5)' : 'translate(0 5)'}
        />
      )}
      {weather === 'rain' && (
        <g strokeLinecap="round">
          <path d={DROPS} stroke={BACKING} strokeWidth="9" />
          <path d={DROPS} stroke="#6cc4ff" strokeWidth="4.4" />
        </g>
      )}
    </svg>
  );
}
