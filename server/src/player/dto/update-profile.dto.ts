import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const UpdateProfileSchema = z.object({
  username: z.string().trim().min(3).max(20).optional(),
  avatar: z.string().min(1).max(512).optional(),
});

export class UpdateProfileDto extends createZodDto(UpdateProfileSchema) {}
