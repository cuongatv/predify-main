import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const ListEventGroupsSchema = z.object({
  category: z.string().max(100).optional(),
  platform: z.enum(['all', 'polymarket', 'kalshi']).default('all').optional(),
  status: z.enum(['all', 'active', 'closed']).default('all').optional(),
  search: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z
    .enum(['volume', 'volume24h', 'volume1w', 'volume1m', 'createdAt', 'name', 'openInterest', 'endDate'])
    .default('volume24h'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export class ListEventGroupsDto extends createZodDto(ListEventGroupsSchema) {}

export type ListEventGroupsInput = z.infer<typeof ListEventGroupsSchema>;
