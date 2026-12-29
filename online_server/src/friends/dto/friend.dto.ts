import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const FriendSchema = z.object({
  friendId: z.uuid(),
});

export class FriendDto extends createZodDto(FriendSchema) {}
