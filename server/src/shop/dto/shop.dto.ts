import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const BuySchema = z.object({
  itemId: z.string(),
  itemType: z.enum([
    'rod',
    'reel',
    'line',
    'hook',
    'bait',
    'groundbait',
    'gadget',
    'repair_kit',
  ]),
  // The shop UI sells at most 99 consumables, and gear one piece at a time.
  quantity: z.number().int().positive().max(99).optional(),
});

export class BuyDto extends createZodDto(BuySchema) {}
