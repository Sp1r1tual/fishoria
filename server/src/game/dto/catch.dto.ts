import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const idString = z.string().min(1).max(64);
const wear = z.number().min(0).max(100);

const CatchSchema = z.object({
  speciesId: idString,
  speciesName: z.string().max(64),
  weight: z.number().min(0).max(1000),
  length: z.number().min(0).max(10000),
  lakeId: idString,
  lakeName: z.string().max(64),
  baitUsed: idString,
  method: z.enum(['float', 'spinning', 'feeder']),
  rodDamage: wear.optional(),
  reelDamage: wear.optional(),
  // Sent by the client but ignored: the server derives both from its config.
  maxWeight: z.number().optional(),
  sizeRank: z.enum(['small', 'good', 'trophy']).optional(),
  isReleased: z.boolean().optional(),
  tackleStrengthExceeded: z.boolean().optional(),
});

export class CatchDto extends createZodDto(CatchSchema) {}
