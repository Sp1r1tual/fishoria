import depthIcon from '@/assets/landing/feature_depth.webp';
import economyIcon from '@/assets/landing/feature_economy.webp';
import spinningIcon from '@/assets/landing/feature_spinning.webp';
import weatherIcon from '@/assets/landing/feature_weather.webp';

/** What the game is about: for the landing and for a new player. */
export const FEATURES = [
  { id: 'depth', icon: depthIcon },
  { id: 'weather', icon: weatherIcon },
  { id: 'spinning', icon: spinningIcon },
  { id: 'economy', icon: economyIcon },
] as const;
