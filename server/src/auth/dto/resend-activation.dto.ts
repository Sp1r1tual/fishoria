import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const ResendActivationSchema = z.object({
  email: z.email(),
  language: z.enum(['en', 'uk']).optional(),
});

export class ResendActivationDto extends createZodDto(ResendActivationSchema) {}
