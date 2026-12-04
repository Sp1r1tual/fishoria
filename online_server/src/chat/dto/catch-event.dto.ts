import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

// Everything here is stored in Redis history and sent to the whole lake.
export const CatchEventSchema = z.object({
  fishId: z.string().max(64).optional(),
  speciesName: z.string().min(1).max(64),
  weight: z.number().positive().max(1000),
  lakeId: z.string().min(1).max(64),
  lakeName: z.string().max(64),
  method: z.enum(['float', 'spinning', 'feeder']),
});

export class CatchEventDto extends createZodDto(CatchEventSchema) {}
