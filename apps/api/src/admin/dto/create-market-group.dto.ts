import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const CreateMarketGroupSchema = z.object({
  name: z.string().min(1).max(500),
  description: z.string().max(5000).optional(),
  category: z.string().max(100).optional(),
});

export class CreateMarketGroupDto extends createZodDto(CreateMarketGroupSchema) {}
