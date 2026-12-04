import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const ClaimQuestSchema = z.object({
  playerQuestId: z.uuid(),
});

export class ClaimQuestDto extends createZodDto(ClaimQuestSchema) {}
