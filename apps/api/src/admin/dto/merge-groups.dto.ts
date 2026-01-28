import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

const MergeGroupsSchema = z.object({
  sourceGroupId: z.string().uuid(),
});

export class MergeGroupsDto extends createZodDto(MergeGroupsSchema) {}
