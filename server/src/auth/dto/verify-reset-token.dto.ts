import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const VerifyResetTokenSchema = z.object({
  token: z.string().min(1, 'Token is required').max(256),
});

export class VerifyResetTokenDto extends createZodDto(VerifyResetTokenSchema) {}
