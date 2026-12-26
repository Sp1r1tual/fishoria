/**
 * Server-side tackle registry.
 * Must stay in sync with client gear.config.ts.
 */

export type RigType = 'float' | 'feeder' | 'spinning';

/** The heaviest fish each item is made for, kg. */
export const TACKLE_MAX_WEIGHT: Record<string, number> = {
  rod_starter: 4,
  rod_basic: 10,
  rod_amateur: 20,
  rod_pro: 35,
  rod_advanced: 52,
  rod_titanium: 70,
  rod_nanotube: 85,
  rod_kraken: 100,

  rod_spinning_basic: 4.5,
  rod_spinning_amateur: 11,
  rod_spinning_classic: 22,
  rod_spinning_pro: 36,
  rod_spinning_advanced: 54,
  rod_spinning_ultra: 70,
  rod_spinning_ocean: 85,
  rod_spinning_leviathan: 100,

  reel_handmade: 3.5,
  reel_basic: 10,
  reel_amateur: 20,
  reel_multi: 35,
  reel_advanced: 52,
  reel_electric: 70,
  reel_marine: 85,
  reel_poseidon: 100,

  line_thread: 3,
  line_mono: 9,
  line_fluorocarbon_basic: 18,
  line_fluoro: 32,
  line_braid_light: 50,
  line_braid: 68,
  line_tungsten: 85,
  line_nanofiber: 100,

  hook_rusted: 4,
  hook_iron: 11,
  hook_steel: 25,
  hook_barbed: 65,
  hook_tungsten: 82,
  hook_kraken: 100,

  hook_feeder_basic: 15,
  hook_feeder_pro: 45,
  hook_feeder_heavy: 80,
  hook_feeder_titan: 100,

  lure_vibrotail: 18,
  lure_spoon: 35,
  lure_wobbler: 65,
  lure_spoon_heavy: 80,
  lure_wobbler_titan: 100,
};

export const isSpinningRod = (rodId: string): boolean =>
  rodId.startsWith('rod_spinning_');

export const getRigType = (hookId: string): RigType => {
  if (hookId.startsWith('lure_')) return 'spinning';
  return hookId.startsWith('hook_feeder_') ? 'feeder' : 'float';
};
