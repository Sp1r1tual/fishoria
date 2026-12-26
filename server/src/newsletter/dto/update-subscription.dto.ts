import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const UpdateSubscriptionSchema = z.object({ isSubscribed: z.boolean() });

export class UpdateSubscriptionDto extends createZodDto(
  UpdateSubscriptionSchema,
) {}
