import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const AddEventToGroupSchema = z.object({
  eventId: z.string().uuid(),
});

export class AddEventToGroupDto extends createZodDto(AddEventToGroupSchema) {}
