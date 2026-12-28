import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const FindPlayersSchema = z.object({
  query: z.string().trim().max(100).default(''),
  banned: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export class FindPlayersDto extends createZodDto(FindPlayersSchema) {}
