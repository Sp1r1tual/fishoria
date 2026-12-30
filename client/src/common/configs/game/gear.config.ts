import type {
  IRodConfig,
  IHookConfig,
  ILineConfig,
  IReelConfig,
  IGadgetConfig,
  IGearByType,
  ShopGearType,
} from '../../types';

import rodStarter from '@/assets/gear/rod_starter.webp';
import rodBasic from '@/assets/gear/rod_basic.webp';
import rodAmateur from '@/assets/gear/rod_amateur.webp';
import rodPro from '@/assets/gear/rod_pro.webp';
import rodAdvanced from '@/assets/gear/rod_advanced.webp';
import rodTitanium from '@/assets/gear/rod_titanium.webp';
import rodNanotube from '@/assets/gear/rod_nanotube.webp';
import rodKraken from '@/assets/gear/rod_kraken.webp';
import rodSpinningBasic from '@/assets/gear/rod_spinning_basic.webp';
import rodSpinningAmateur from '@/assets/gear/rod_spinning_amateur.webp';
import rodSpinningClassic from '@/assets/gear/rod_spinning_classic.webp';
import rodSpinningPro from '@/assets/gear/rod_spinning_pro.webp';
import rodSpinningAdvanced from '@/assets/gear/rod_spinning_advanced.webp';
import rodSpinningUltra from '@/assets/gear/rod_spinning_ultra.webp';
import rodSpinningOcean from '@/assets/gear/rod_spinning_ocean.webp';
import rodSpinningLeviathan from '@/assets/gear/rod_spinning_leviathan.webp';

import reelHandmade from '@/assets/gear/reel_handmade.webp';
import reelBasic from '@/assets/gear/reel_basic.webp';
import reelAmateur from '@/assets/gear/reel_amateur.webp';
import reelMulti from '@/assets/gear/reel_multi.webp';
import reelAdvanced from '@/assets/gear/reel_advanced.webp';
import reelElectric from '@/assets/gear/reel_electric.webp';
import reelMarine from '@/assets/gear/reel_marine.webp';
import reelPoseidon from '@/assets/gear/reel_poseidon.webp';

import lineThread from '@/assets/gear/line_thread.webp';
import lineMono from '@/assets/gear/line_mono.webp';
import lineFluorocarbonBasic from '@/assets/gear/line_fluorocarbon_basic.webp';
import lineFluoro from '@/assets/gear/line_fluoro.webp';
import lineBraidLight from '@/assets/gear/line_braid_light.webp';
import lineBraid from '@/assets/gear/line_braid.webp';
import lineTungsten from '@/assets/gear/line_tungsten.webp';
import lineNanofiber from '@/assets/gear/line_nanofiber.webp';

import hookRusted from '@/assets/gear/hook_rusted.webp';
import hookIron from '@/assets/gear/hook_iron.webp';
import hookSteel from '@/assets/gear/hook_steel.webp';
import hookBarbed from '@/assets/gear/hook_barbed.webp';
import hookFeederBasic from '@/assets/gear/hook_feeder_basic.webp';
import hookFeederPro from '@/assets/gear/hook_feeder_pro.webp';
import lureSpoon from '@/assets/gear/lure_spoon.webp';
import hookTungsten from '@/assets/gear/hook_tungsten.webp';
import hookKraken from '@/assets/gear/hook_kraken.webp';
import hookFeederHeavy from '@/assets/gear/hook_feeder_heavy.webp';
import hookFeederTitan from '@/assets/gear/hook_feeder_titan.webp';
import lureSpoonHeavy from '@/assets/gear/lure_spoon_heavy.webp';
import lureWobblerTitan from '@/assets/gear/lure_wobbler_titan.webp';
import vLure from '@/assets/ui/vibrating_lure.webp';
import wLure from '@/assets/ui/wobbler_lure.webp';

import echoSounderIcon from '@/assets/ui/echo_sounder.webp';
import repairKitIcon from '@/assets/ui/repair_kit.webp';

export const SHOP_RODS: IRodConfig[] = [
  {
    id: 'rod_starter',
    price: 0,
    maxWeight: 4.0,
    rodCategory: 'float',
    icon: rodStarter,
    lowest: 0.11,
  },
  {
    id: 'rod_basic',
    price: 500,
    maxWeight: 10.0,
    rodCategory: 'float',
    icon: rodBasic,
    lowest: 0.13,
  },
  {
    id: 'rod_amateur',
    price: 1500,
    maxWeight: 20.0,
    rodCategory: 'float',
    icon: rodAmateur,
    lowest: 0.16,
  },
  {
    id: 'rod_pro',
    price: 4000,
    maxWeight: 35.0,
    rodCategory: 'float',
    icon: rodPro,
    lowest: 0.2,
  },
  {
    id: 'rod_advanced',
    price: 8000,
    maxWeight: 52.0,
    rodCategory: 'float',
    icon: rodAdvanced,
    lowest: 0.21,
  },
  {
    id: 'rod_titanium',
    price: 12500,
    maxWeight: 70.0,
    rodCategory: 'float',
    icon: rodTitanium,
    lowest: 0.22,
  },
  {
    id: 'rod_nanotube',
    price: 19500,
    maxWeight: 85.0,
    rodCategory: 'float',
    icon: rodNanotube,
    lowest: 0.22,
  },
  {
    id: 'rod_kraken',
    price: 28500,
    maxWeight: 100.0,
    rodCategory: 'float',
    icon: rodKraken,
    lowest: 0.19,
  },

  {
    id: 'rod_spinning_basic',
    price: 0,
    maxWeight: 4.5,
    rodCategory: 'spinning',
    icon: rodSpinningBasic,
    lowest: 0.23,
  },
  {
    id: 'rod_spinning_amateur',
    price: 600,
    maxWeight: 11.0,
    rodCategory: 'spinning',
    icon: rodSpinningAmateur,
    lowest: 0.23,
  },
  {
    id: 'rod_spinning_classic',
    price: 1800,
    maxWeight: 22.0,
    rodCategory: 'spinning',
    icon: rodSpinningClassic,
    lowest: 0.23,
  },
  {
    id: 'rod_spinning_pro',
    price: 4500,
    maxWeight: 36.0,
    rodCategory: 'spinning',
    icon: rodSpinningPro,
    lowest: 0.24,
  },
  {
    id: 'rod_spinning_advanced',
    price: 9000,
    maxWeight: 54.0,
    rodCategory: 'spinning',
    icon: rodSpinningAdvanced,
    lowest: 0.24,
  },
  {
    id: 'rod_spinning_ultra',
    price: 15000,
    maxWeight: 70.0,
    rodCategory: 'spinning',
    icon: rodSpinningUltra,
    lowest: 0.24,
  },
  {
    id: 'rod_spinning_ocean',
    price: 22000,
    maxWeight: 85.0,
    rodCategory: 'spinning',
    icon: rodSpinningOcean,
    lowest: 0.26,
  },
  {
    id: 'rod_spinning_leviathan',
    price: 30000,
    maxWeight: 100.0,
    rodCategory: 'spinning',
    icon: rodSpinningLeviathan,
    lowest: 0.26,
  },
];

export const SHOP_HOOKS: IHookConfig[] = [
  {
    id: 'hook_rusted',
    price: 0,
    maxWeight: 4.0,
    quality: 0.85,
    rigType: 'float',
    icon: hookRusted,
  },
  {
    id: 'hook_iron',
    price: 60,
    maxWeight: 11.0,
    quality: 0.92,
    rigType: 'float',
    icon: hookIron,
  },
  {
    id: 'hook_steel',
    price: 200,
    maxWeight: 25.0,
    quality: 0.97,
    rigType: 'float',
    icon: hookSteel,
  },
  {
    id: 'hook_barbed',
    price: 650,
    maxWeight: 65.0,
    quality: 0.99,
    rigType: 'float',
    icon: hookBarbed,
  },
  {
    id: 'hook_tungsten',
    price: 1500,
    maxWeight: 82.0,
    quality: 0.99,
    rigType: 'float',
    icon: hookTungsten,
  },
  {
    id: 'hook_kraken',
    price: 2500,
    maxWeight: 100.0,
    quality: 0.99,
    rigType: 'float',
    icon: hookKraken,
  },
  {
    id: 'hook_feeder_basic',
    price: 120,
    maxWeight: 15.0,
    quality: 0.9,
    rigType: 'feeder',
    icon: hookFeederBasic,
  },
  {
    id: 'hook_feeder_pro',
    price: 1200,
    maxWeight: 45.0,
    quality: 0.98,
    rigType: 'feeder',
    icon: hookFeederPro,
  },
  {
    id: 'hook_feeder_heavy',
    price: 1700,
    maxWeight: 80.0,
    quality: 0.99,
    rigType: 'feeder',
    icon: hookFeederHeavy,
  },
  {
    id: 'hook_feeder_titan',
    price: 2700,
    maxWeight: 100.0,
    quality: 0.99,
    rigType: 'feeder',
    icon: hookFeederTitan,
  },
  {
    id: 'lure_vibrotail',
    price: 100,
    maxWeight: 18.0,
    quality: 0.93,
    rigType: 'spinning',
    lureType: 'vibrotail',
    icon: vLure,
  },
  {
    id: 'lure_spoon',
    price: 300,
    maxWeight: 35.0,
    quality: 0.96,
    rigType: 'spinning',
    lureType: 'spoon',
    icon: lureSpoon,
  },
  {
    id: 'lure_wobbler',
    price: 1500,
    maxWeight: 65.0,
    quality: 0.98,
    rigType: 'spinning',
    lureType: 'wobbler',
    icon: wLure,
  },
  {
    id: 'lure_spoon_heavy',
    price: 2000,
    maxWeight: 80.0,
    quality: 0.98,
    rigType: 'spinning',
    lureType: 'spoon',
    icon: lureSpoonHeavy,
  },
  {
    id: 'lure_wobbler_titan',
    price: 2800,
    maxWeight: 100.0,
    quality: 0.99,
    rigType: 'spinning',
    lureType: 'wobbler',
    icon: lureWobblerTitan,
  },
];

export const SHOP_LINES: ILineConfig[] = [
  {
    id: 'line_thread',
    price: 0,
    maxWeight: 3.0,
    totalLength: 300,
    icon: lineThread,
  },
  {
    id: 'line_mono',
    price: 150,
    maxWeight: 9.0,
    totalLength: 300,
    icon: lineMono,
  },
  {
    id: 'line_fluorocarbon_basic',
    price: 500,
    maxWeight: 18.0,
    totalLength: 300,
    icon: lineFluorocarbonBasic,
  },
  {
    id: 'line_fluoro',
    price: 1000,
    maxWeight: 32.0,
    totalLength: 300,
    icon: lineFluoro,
  },
  {
    id: 'line_braid_light',
    price: 1800,
    maxWeight: 50.0,
    totalLength: 300,
    icon: lineBraidLight,
  },
  {
    id: 'line_braid',
    price: 3000,
    maxWeight: 68.0,
    totalLength: 300,
    icon: lineBraid,
  },
  {
    id: 'line_tungsten',
    price: 4300,
    maxWeight: 85.0,
    totalLength: 300,
    icon: lineTungsten,
  },
  {
    id: 'line_nanofiber',
    price: 6000,
    maxWeight: 100.0,
    totalLength: 300,
    icon: lineNanofiber,
  },
];

export const SHOP_REELS: IReelConfig[] = [
  {
    id: 'reel_handmade',
    price: 0,
    speed: 1.0,
    maxWeight: 3.5,
    icon: reelHandmade,
  },
  {
    id: 'reel_basic',
    price: 400,
    speed: 1.1,
    maxWeight: 10.0,
    icon: reelBasic,
  },
  {
    id: 'reel_amateur',
    price: 1200,
    speed: 1.14,
    maxWeight: 20.0,
    icon: reelAmateur,
  },
  {
    id: 'reel_multi',
    price: 3000,
    speed: 1.18,
    maxWeight: 35.0,
    icon: reelMulti,
  },
  {
    id: 'reel_advanced',
    price: 6500,
    speed: 1.21,
    maxWeight: 52.0,
    icon: reelAdvanced,
  },
  {
    id: 'reel_electric',
    price: 12000,
    speed: 1.24,
    maxWeight: 70.0,
    icon: reelElectric,
  },
  {
    id: 'reel_marine',
    price: 18000,
    speed: 1.27,
    maxWeight: 85.0,
    icon: reelMarine,
  },
  {
    id: 'reel_poseidon',
    price: 28500,
    speed: 1.3,
    maxWeight: 100.0,
    icon: reelPoseidon,
  },
];

export const SHOP_GADGETS: IGadgetConfig[] = [
  {
    id: 'repair_kit',
    price: 350,
    icon: repairKitIcon,
  },
  {
    id: 'echo_sounder',
    price: 5000,
    icon: echoSounderIcon,
  },
];

export const GEAR_SHOP: { [T in ShopGearType]: IGearByType[T][] } = {
  rod: SHOP_RODS,
  reel: SHOP_REELS,
  line: SHOP_LINES,
  hook: SHOP_HOOKS,
  gadget: SHOP_GADGETS,
};

export const findGear = <T extends ShopGearType>(
  type: T,
  id?: string,
): IGearByType[T] | undefined => GEAR_SHOP[type].find((item) => item.id === id);
