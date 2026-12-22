/**
 * Server-side fish registry used to validate catches.
 * Must stay in sync with client fish.config.ts and lakes.config.ts.
 */

export interface IFishSpeciesLimits {
  minWeight: number;
  maxWeight: number;
}

export const FISH_SPECIES_LIMITS: Record<string, IFishSpeciesLimits> = {
  perch: { minWeight: 0.12, maxWeight: 2 },
  pike: { minWeight: 0.5, maxWeight: 10 },
  carp: { minWeight: 1, maxWeight: 14 },
  crucian: { minWeight: 0.25, maxWeight: 3 },
  roach: { minWeight: 0.15, maxWeight: 1.2 },
  zander: { minWeight: 0.75, maxWeight: 12 },
  ruffe: { minWeight: 0.08, maxWeight: 0.4 },
  catfish: { minWeight: 2, maxWeight: 50 },
  grass_carp: { minWeight: 1, maxWeight: 25 },
  american_catfish: { minWeight: 0.1, maxWeight: 2.5 },
  asp: { minWeight: 0.5, maxWeight: 7.0 },
  bream: { minWeight: 0.4, maxWeight: 6.0 },
  crayfish: { minWeight: 0.05, maxWeight: 0.35 },
  eel: { minWeight: 0.4, maxWeight: 4.5 },
  gudgeon: { minWeight: 0.02, maxWeight: 0.15 },
  silver_carp: { minWeight: 2.0, maxWeight: 35.0 },
  tench: { minWeight: 0.3, maxWeight: 4.5 },
  weatherfish: { minWeight: 0.05, maxWeight: 0.3 },
  pond_turtle: { minWeight: 0.3, maxWeight: 2.0 },
  rotan: { minWeight: 0.03, maxWeight: 0.35 },
  chub: { minWeight: 0.2, maxWeight: 4.0 },
  brown_trout: { minWeight: 0.15, maxWeight: 3.5 },
  grayling: { minWeight: 0.1, maxWeight: 1.8 },
  barbel: { minWeight: 0.4, maxWeight: 5.5 },
  danube_salmon: { minWeight: 1.5, maxWeight: 15.0 },
  spiny_dogfish: { minWeight: 1.5, maxWeight: 12.0 },
  turbot: { minWeight: 1.0, maxWeight: 8.5 },
  red_mullet: { minWeight: 0.04, maxWeight: 0.35 },
  garfish: { minWeight: 0.08, maxWeight: 1.2 },
  goby: { minWeight: 0.03, maxWeight: 0.5 },
  annular_seabream: { minWeight: 0.05, maxWeight: 0.5 },
  horse_mackerel: { minWeight: 0.05, maxWeight: 0.4 },
  mullet: { minWeight: 0.1, maxWeight: 3.5 },
  beluga: { minWeight: 10.0, maxWeight: 80.0 },
  bonito: { minWeight: 2.0, maxWeight: 12.0 },
  hake: { minWeight: 1.0, maxWeight: 8.5 },
};

/** Which species live in which lake. */
export const LAKE_SPECIES: Record<string, readonly string[]> = {
  forest_lake: [
    'perch',
    'pike',
    'roach',
    'crucian',
    'tench',
    'ruffe',
    'weatherfish',
  ],
  pasture_canal: [
    'asp',
    'bream',
    'american_catfish',
    'eel',
    'gudgeon',
    'crayfish',
    'pike',
    'perch',
    'roach',
    'crucian',
  ],
  fish_farm: [
    'carp',
    'grass_carp',
    'crucian',
    'zander',
    'catfish',
    'roach',
    'perch',
    'silver_carp',
    'crayfish',
    'bream',
  ],
  city_lake: [
    'perch',
    'roach',
    'crucian',
    'bream',
    'carp',
    'tench',
    'silver_carp',
    'rotan',
    'chub',
    'pond_turtle',
  ],
  mountain_river: [
    'asp',
    'weatherfish',
    'brown_trout',
    'grayling',
    'barbel',
    'danube_salmon',
    'pike',
    'catfish',
    'gudgeon',
    'bream',
  ],
  black_sea: [
    'zander',
    'eel',
    'spiny_dogfish',
    'turbot',
    'red_mullet',
    'garfish',
    'goby',
    'annular_seabream',
    'horse_mackerel',
    'mullet',
    'beluga',
    'bonito',
    'hake',
  ],
};

/** Mirrors `unlockLevel` in the client lakes config. */
export const LAKE_UNLOCK_LEVELS: Record<string, number> = {
  forest_lake: 1,
  pasture_canal: 2,
  fish_farm: 2,
  city_lake: 3,
  mountain_river: 4,
  black_sea: 7,
};

/** A catch at or above this share of the species max weight is a trophy. */
export const TROPHY_WEIGHT_RATIO = 0.75;

/** Mirrors client CATCH_RESULT length formula: weight * lengthPerKg + jitter. */
export const CATCH_LENGTH = {
  minLength: 5,
  lengthPerKg: 20,
  lengthJitter: 10,
} as const;

/**
 * Gear wear the server applies at least once per landed fish, whatever the
 * client reports. Roughly a few seconds of the lightest possible fight.
 */
export const MIN_WEAR_PER_CATCH = {
  rod: 0.05,
  reel: 0.05,
} as const;
