import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const MarkReadSchema = z.object({
  lakeId: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9_]+$/),
  messageId: z.string().min(1).max(128),
  type: z.enum(['chat', 'system']),
});

export class MarkReadDto extends createZodDto(MarkReadSchema) {}
