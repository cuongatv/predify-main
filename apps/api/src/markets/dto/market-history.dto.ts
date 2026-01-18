import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const MarketHistorySchema = z
  .object({
    contractId: z.string().uuid().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    interval: z.enum(['1h', '1d', '1w']).default('1d'),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate <= data.endDate;
      }
      return true;
    },
    { message: 'startDate must be before or equal to endDate' }
  );

export class MarketHistoryDto extends createZodDto(MarketHistorySchema) {}

export type MarketHistoryInput = z.infer<typeof MarketHistorySchema>;
