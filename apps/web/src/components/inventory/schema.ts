import { z } from 'zod';

export const adjustStockSchema = z.object({
  quantityChange: z.number().int().refine(val => val !== 0, {
    message: "Quantity change cannot be zero",
  }),
  reason: z.enum(['CYCLE_COUNT', 'SHRINKAGE', 'FOUND', 'EXPIRED']),
});

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
