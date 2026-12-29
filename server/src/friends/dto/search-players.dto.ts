import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const SearchPlayersSchema = z.object({
  query: z.string().trim().min(2).max(20),
});

export class SearchPlayersDto extends createZodDto(SearchPlayersSchema) {}
