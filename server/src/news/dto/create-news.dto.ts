import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

import { SUPPORTED_LANGUAGES } from '../../common/utils/language.util';

const LocalizedTextSchema = z.partialRecord(
  z.enum(SUPPORTED_LANGUAGES),
  z.string().min(1),
);

const CreateNewsSchema = z.object({
  title: LocalizedTextSchema,
  content: LocalizedTextSchema,
  imageUrl: z.url().optional(),
});

export class CreateNewsDto extends createZodDto(CreateNewsSchema) {}
