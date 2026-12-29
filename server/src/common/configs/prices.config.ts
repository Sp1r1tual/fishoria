import { isLure } from '../utils/lure.util';

/**
 * Server-side price registry.
 * Must stay in sync with client configs (gear.config.ts, bait.config.ts, groundbait.config.ts).
 */

const ITEM_PRICES: Record<string, number> = {
  rod_starter: 0,
  rod_basic: 500,
  rod_amateur: 1500,
  rod_pro: 4000,
  rod_advanced: 8000,
  rod_titanium: 12500,
  rod_nanotube: 19500,
  rod_kraken: 28500,

  rod_spinning_basic: 0,
  rod_spinning_amateur: 600,
  rod_spinning_classic: 1800,
  rod_spinning_pro: 4500,
  rod_spinning_advanced: 9000,
  rod_spinning_ultra: 15000,
  rod_spinning_ocean: 22000,
  rod_spinning_leviathan: 30000,

  reel_handmade: 0,
  reel_basic: 400,
  reel_amateur: 1200,
  reel_multi: 3000,
  reel_advanced: 6500,
  reel_electric: 12000,
  reel_marine: 18000,
  reel_poseidon: 28500,

  line_thread: 0,
  line_mono: 150,
  line_fluorocarbon_basic: 500,
  line_fluoro: 1000,
  line_braid_light: 1800,
  line_braid: 3000,
  line_tungsten: 4300,
  line_nanofiber: 6000,

  hook_rusted: 0,
  hook_iron: 60,
  hook_steel: 200,
  hook_barbed: 650,
  hook_tungsten: 1500,
  hook_kraken: 2500,

  hook_feeder_basic: 120,
  hook_feeder_pro: 1200,
  hook_feeder_heavy: 1700,
  hook_feeder_titan: 2700,

  lure_vibrotail: 100,
  lure_spoon: 300,
  lure_wobbler: 1500,
  lure_spoon_heavy: 2000,
  lure_wobbler_titan: 2800,

  worm: 2,
  maggot: 2,
  bread: 1,
  corn: 5,
  dough: 2,
  live_bait: 6,

  vanillin: 15,
  peas: 50,
  dried_blood: 60,

  echo_sounder: 5000,
  repair_kit: 350,
};

const FISH_SELL_MULTIPLIER = 11;

export const FISH_SPECIES_MULTIPLIERS: Record<string, number> = {
  perch: 1.5,
  pike: 1.6,
  carp: 1.5,
  crucian: 1.4,
  roach: 1.5,
  zander: 1.8,
  ruffe: 3,
  catfish: 1.5,
  grass_carp: 1.3,
  american_catfish: 1.6,
  asp: 1.8,
  bream: 1.5,
  crayfish: 9,
  eel: 4,
  gudgeon: 8,
  silver_carp: 0.9,
  tench: 2.2,
  weatherfish: 5,
  pond_turtle: 1,
  rotan: 4,
  chub: 2.4,
  brown_trout: 4,
  grayling: 4.5,
  barbel: 3,
  danube_salmon: 6,
  spiny_dogfish: 3.6,
  turbot: 3.6,
  red_mullet: 20,
  garfish: 8,
  goby: 4,
  annular_seabream: 14,
  horse_mackerel: 10,
  mullet: 5,
  beluga: 4.5,
  bonito: 4.2,
  hake: 3.3,
};

export type ShopItemType =
  | 'rod'
  | 'reel'
  | 'line'
  | 'hook'
  | 'bait'
  | 'groundbait'
  | 'gadget'
  | 'repair_kit';

const BAIT_IDS = new Set([
  'worm',
  'maggot',
  'bread',
  'corn',
  'dough',
  'live_bait',
]);
const GROUNDBAIT_IDS = new Set(['vanillin', 'peas', 'dried_blood']);

export const isBaitId = (itemId: string) => BAIT_IDS.has(itemId);
export const isGroundbaitId = (itemId: string) => GROUNDBAIT_IDS.has(itemId);

export function getShopItemType(itemId: string): ShopItemType | null {
  if (!(itemId in ITEM_PRICES)) return null;

  if (BAIT_IDS.has(itemId)) return 'bait';
  if (GROUNDBAIT_IDS.has(itemId)) return 'groundbait';
  if (itemId === 'echo_sounder') return 'gadget';
  if (itemId === 'repair_kit') return 'repair_kit';
  if (itemId.startsWith('rod_')) return 'rod';
  if (itemId.startsWith('reel_')) return 'reel';
  if (itemId.startsWith('line_')) return 'line';
  if (itemId.startsWith('hook_') || isLure(itemId)) return 'hook';

  return null;
}

export function getItemPrice(itemId: string): number {
  const price = ITEM_PRICES[itemId];

  if (price === undefined) {
    throw new Error(`Unknown item ID: ${itemId}`);
  }

  return price;
}

export function getFishSellPrice(speciesId: string, weight: number): number {
  const multiplier = FISH_SPECIES_MULTIPLIERS[speciesId] || 1.0;
  return Math.ceil(weight * FISH_SELL_MULTIPLIER * multiplier);
}
