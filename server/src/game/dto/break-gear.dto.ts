import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const wear = z.number().min(0).max(100);

const BreakSchema = z.object({
  type: z.enum(['rod', 'reel', 'line', 'hook', 'bait']),
  baitId: z.string().min(1).max(64).optional(),
  lostMeters: z.number().min(0).max(10000).optional(),
  rodDamage: wear.optional(),
  reelDamage: wear.optional(),
});

export class BreakDto extends createZodDto(BreakSchema) {}
