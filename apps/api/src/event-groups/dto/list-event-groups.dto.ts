import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const ListEventGroupsSchema = z.object({
  category: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z
    .enum(['volume', 'createdAt', 'name'])
    .default('volume'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export class ListEventGroupsDto extends createZodDto(ListEventGroupsSchema) {}

export type ListEventGroupsInput = z.infer<typeof ListEventGroupsSchema>;
