import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const MAX_MINUTES = 7 * 24 * 60;
const MessageSchema = z.string().trim().max(300).default('');

export const CloseGameSchema = z.object({
  /** Without it: as planned, or now. */
  startsInMinutes: z.number().int().min(0).max(MAX_MINUTES).optional(),
  /** 0: the players are not told. Without it the promise stays as it was. */
  lastsMinutes: z.number().int().min(0).max(MAX_MINUTES).optional(),
  messageUk: MessageSchema,
  messageEn: MessageSchema,
});

export class CloseGameDto extends createZodDto(CloseGameSchema) {}
