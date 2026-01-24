import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const ListMarketsSchema = z.object({
  platform: z.enum(['polymarket', 'kalshi']).optional(),
  category: z.string().max(100).optional(),
  status: z.enum(['active', 'closed', 'resolved']).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.enum(['volume', 'createdAt', 'endDate', 'name']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export class ListMarketsDto extends createZodDto(ListMarketsSchema) {}

export type ListMarketsInput = z.infer<typeof ListMarketsSchema>;
