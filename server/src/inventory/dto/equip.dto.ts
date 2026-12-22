import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

/** The client queues changes made during a cast and sends them together. */
const MAX_EQUIPS_PER_REQUEST = 200;

const EquipItemSchema = z.object({
  targetType: z.enum(['rod', 'reel', 'line', 'hook', 'bait', 'groundbait']),
  uid: z.string().nullable().optional(),
  targetId: z.string().nullable().optional(),
});

const EquipSchema = z.object({
  targetType: z
    .enum(['rod', 'reel', 'line', 'hook', 'bait', 'groundbait'])
    .optional(),
  uid: z.string().nullable().optional(),
  targetId: z.string().nullable().optional(),

  equips: z.array(EquipItemSchema).max(MAX_EQUIPS_PER_REQUEST).optional(),
});

export class EquipDto extends createZodDto(EquipSchema) {}
