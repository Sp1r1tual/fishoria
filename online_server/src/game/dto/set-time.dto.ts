import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const SetTimeSchema = z.object({
  // null brings the usual time back.
  hour: z.number().int().min(0).max(23).nullable(),
});

export class SetTimeDto extends createZodDto(SetTimeSchema) {}
