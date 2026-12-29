import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const DirectMessageSchema = z.object({
  friendId: z.uuid(),
  text: z.string().trim().min(1).max(300),
});

export class DirectMessageDto extends createZodDto(DirectMessageSchema) {}
