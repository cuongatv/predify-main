import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const MarketParamsSchema = z.object({
  id: z.string().uuid('Invalid market ID format'),
});

export class MarketParamsDto extends createZodDto(MarketParamsSchema) {}

export type MarketParamsInput = z.infer<typeof MarketParamsSchema>;
