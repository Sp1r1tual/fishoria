import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const JoinSchema = z.object({
  lakeId: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9_]+$/),
});

export class JoinDto extends createZodDto(JoinSchema) {}
