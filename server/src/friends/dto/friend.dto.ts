import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const FriendSchema = z.object({
  userId: z.uuid(),
});

export class FriendDto extends createZodDto(FriendSchema) {}
