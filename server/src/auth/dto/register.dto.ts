import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

import { PASSWORD_MAX_LENGTH } from './password.constants';

const RegisterSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(PASSWORD_MAX_LENGTH),
  username: z.string().trim().min(3).max(20),
  language: z.enum(['en', 'uk']).optional().default('en'),
});

export class RegisterDto extends createZodDto(RegisterSchema) {}
