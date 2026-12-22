import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

import { PASSWORD_MAX_LENGTH } from './password.constants';

const ResetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(PASSWORD_MAX_LENGTH),
});

export class ResetPasswordDto extends createZodDto(ResetPasswordSchema) {}
